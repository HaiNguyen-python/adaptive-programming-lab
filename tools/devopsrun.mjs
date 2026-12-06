#!/usr/bin/env node
/**
 * Checks DevOps lesson items with the real tools, all of them in Docker (nothing is installed on this computer):
 *
 *   env 'docker'     Docker CLI, Dockerfiles, images, volumes, networks, docker compose. A private Docker daemon
 *                    (docker:29.10.1-dind) runs in one container for the whole check, so nothing touches the images or
 *                    containers of this computer. Items run one after another; before each run the daemon is reset to
 *                    its base images (DOCKER_BASE_IMAGES), so `docker images` / `docker ps -a` are the same every time.
 *   env 'k8s'        kubectl against a real Kubernetes cluster (k3s, rancher/k3s:v1.36.7-k3s1) started once per check.
 *                    Every run gets its own namespace, shown as `default`, and its own kubectl container.
 *   env 'terraform'  hashicorp/terraform:1.17.3 in a fresh container per run, providers that need no cloud account
 *                    (TF_PROVIDERS: local, random, null; `terraform_data` is built in).
 *   env 'ci'         GitHub Actions style workflow files: parsed with a real YAML parser (mikefarah/yq:4.54.3), then
 *                    every job's `run` steps run with bash, as GitHub runs them, on Ubuntu 24.04 (tools/devops/ci.Dockerfile).
 *
 * Content format: docs/VERIFY_TOOLS.md. In short, a course with language `shell` sets `env` (course, lesson or item);
 * `env: 'linux'` (the default) is the Linux course runner (tools/linuxrun.mjs). Items are like Linux items (transcripts
 * of "$ " commands; predict, fill, order, spot with commands), plus:
 *   files: { 'Dockerfile': [lines], 'web.yaml': [lines] }   written into the working folder before anything runs
 *   file: 'Dockerfile', run: ['docker build -q -t hi .', 'docker run --rm hi']
 *       "file mode": `code` (or the order item's `lines`) IS that file; the `run` commands run after writing it and what
 *       they print together is the item's output / answer / expect. CI items are always in file mode (the workflow).
 *   dir: 'shop'      name of the working folder (/home/ada/<dir>, default app; docker compose names things after it)
 *
 * What may differ between runs is normalised in the shown text AND the real output before comparing (NORMALIZERS
 * below, listed in docs/VERIFY_TOOLS.md). A line that is exactly `...` in shown output stands for any number of lines
 * (trimmed output); the learner sees the `...`.
 *
 * Library:  checkItems(entries) with entries [{ item, kind, where, env }] -> { problems, runs }
 * CLI for authors (prints the real transcript to copy into a lesson):
 *   node tools/devopsrun.mjs --env docker --file Dockerfile=./Dockerfile "docker build -q -t hi ." "docker run --rm hi"
 *   node tools/devopsrun.mjs --env k8s --file web.yaml=./web.yaml "kubectl apply -f web.yaml" -- "kubectl get pods"
 *       (commands before -- are silent setup, as in tools/linuxrun.mjs)
 *   node tools/devopsrun.mjs --env ci --file .github/workflows/ci.yml=./ci.yml [--file app.py=./app.py]
 *   node tools/devopsrun.mjs --clean        remove the cache volumes, the CI image and tools/.devops-cache
 * Set DEVOPS_NOCACHE=1 to ignore the result cache (tools/.devops-cache). Run one check at a time per computer.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fillCode, countBlanks } from '../js/engine/content.js';
import { gradeFill, gradeOrder, normOut } from '../js/engine/grade.js';
import { parseRun, parseTranscript, toCommands } from './linuxrun.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(HERE, '.devops-cache');
const CACHE_VERSION = 1;
const NOCACHE = !!process.env.DEVOPS_NOCACHE;
const M = '\x1e';

export const ENVS = ['docker', 'k8s', 'terraform', 'ci'];
export const IMAGES = {
  dind: 'docker:29.10.1-dind',
  k3s: 'rancher/k3s:v1.36.7-k3s1',
  terraform: 'hashicorp/terraform:1.17.3',
  yq: 'mikefarah/yq:4.54.3',
  ciBase: 'ubuntu:24.04',
};
/** Images inside the private Docker daemon. Items may use these (pulled once, kept in the volume codelab-devops-dind). */
export const DOCKER_BASE_IMAGES = ['alpine:3.24.4', 'busybox:1.37.0', 'nginx:1.30.8-alpine', 'python:3.13.18-alpine', 'redis:8.6.8-alpine'];
/** Images the Kubernetes cluster has ready (pulled once into the volume codelab-devops-k3s). */
export const K8S_IMAGES = ['busybox:1.37.0', 'nginx:1.30.8-alpine'];
/** Terraform providers available offline (exact versions). Items must pin these exact versions. */
export const TF_PROVIDERS = { local: '2.5.2', random: '3.6.3', null: '3.2.3' };
const VOL = { dind: 'codelab-devops-dind', k3s: 'codelab-devops-k3s', tf: 'codelab-devops-tf' };
const NAME = { dind: 'codelab-devops-dind', k3s: 'codelab-devops-k3s' };
const LABEL = 'codelab.devops=1';
const HOME = '/home/ada';
const TIMEOUT = { docker: 240000, k8s: 240000, terraform: 180000, ci: 120000 };
const CONCURRENCY = { docker: 1, k8s: 4, terraform: 4, ci: 4 };

// ---------------------------------------------------------------- normalising

const ALPHA = 'bcdfghjklmnpqrstvwxz2456789'; // the letters Kubernetes uses for generated name suffixes
const COMMON = [
  ['ANSI colour codes are removed', (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')],
  ['runs of spaces inside a line count as one space (table columns widen with ids, ages and IPs)', (s) => s.replace(/(\S) {2,}(?=\S)/g, '$1 ')],
];
/** [description, function] per environment, applied in order after COMMON. Listed in docs/VERIFY_TOOLS.md. */
export const NORMALIZERS = {
  docker: [
    ['digests: sha256:<64 hex> -> sha256:<digest>', (s) => s.replace(/sha256:[0-9a-f]{64}/g, 'sha256:<digest>')],
    ['full container / image ids (64 hex) -> <id>', (s) => s.replace(/\b[0-9a-f]{64}\b/g, '<id>')],
    ['short container / image ids (12 hex) -> <id>', (s) => s.replace(/\b[0-9a-f]{12}\b/g, '<id>')],
    ['relative times: "5 seconds ago", "About a minute ago" -> <time> ago', (s) => s.replace(/\b(?:About an?|Less than a|\d+) (?:second|minute|hour|day|week|month|year)s? ago\b/g, '<time> ago')],
    ['uptimes: "Up 3 seconds" -> Up <time>', (s) => s.replace(/\bUp (?:About an?|Less than a|\d+) (?:second|minute|hour|day|week|month|year)s?\b/g, 'Up <time>')],
    ['durations with a decimal point: 0.3s -> <t>s', (s) => s.replace(/\b\d+\.\d+s\b/g, '<t>s')],
  ],
  k8s: [
    ['"Waiting for ... rollout to finish" lines are dropped (how many appear depends on timing)', (s) => s.split('\n').filter((l) => !/^Waiting for (?:deployment|daemon set|partitioned roll out|rollout|statefulset)\b.*$/.test(l)).join('\n')],
    ['pod names: web-778d879d8d-bt8v2 -> web-<hash>-<id>', (s) => s.replace(new RegExp(`\\b([a-z0-9][-a-z0-9]*?)-[${ALPHA}]{6,10}-[${ALPHA}]{5}\\b`, 'g'), '$1-<hash>-<id>')],
    ['replica set names: web-778d879d8d -> web-<hash>', (s) => s.replace(new RegExp(`\\b([a-z0-9][-a-z0-9]*?)-(?=[${ALPHA}]*\\d)[${ALPHA}]{8,10}\\b`, 'g'), '$1-<hash>')],
    ['pods of jobs: report-x7k2q -> report-<id>', (s) => s.replace(new RegExp(`\\b([a-z0-9][-a-z0-9]*?[a-z0-9])-(?=[${ALPHA}]*\\d)[${ALPHA}]{5}\\b`, 'g'), '$1-<id>')],
    ['ages: 9s, 2m30s, 5d -> <age>', (s) => s.replace(/(^|\s)\d+[smhdy](?:\d+[smh])?(?=\s|$)/gm, '$1<age>')],
    ['cluster and pod IPs (10.42.x.x, 10.43.x.x) -> <ip>', (s) => s.replace(/\b10\.4[23]\.\d{1,3}\.\d{1,3}\b/g, '<ip>')],
    ['timestamps (RFC 1123 and ISO 8601) -> <time>', (s) => s.replace(/\b[A-Z][a-z]{2}, \d\d [A-Z][a-z]{2} \d{4} \d\d:\d\d:\d\d [+-]\d{4}\b/g, '<time>').replace(/\b\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z\b/g, '<time>')],
    ['object uids -> <uid>', (s) => s.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, '<uid>')],
  ],
  terraform: [
    ['"Still creating... [10s elapsed]" lines are dropped', (s) => s.split('\n').filter((l) => !/: Still [a-z]+\.\.\. \[\d+[ms\d]* elapsed\]$/.test(l)).join('\n')],
    ['"complete after 2s" -> after <t>', (s) => s.replace(/\bafter \d+(?:m\d+)?s\b/g, 'after <t>')],
  ],
  ci: [],
};

/** Normalise output for comparison (both the shown text and the real output). */
export function norm(env, text) {
  let s = normOut(String(text ?? '').replace(/\r/g, ''));
  for (const [, f] of [...COMMON, ...(NORMALIZERS[env] || [])]) s = f(s);
  return normOut(s).replace(/^\n+/, '');
}

/** Does the shown text match the real one? A shown line that is exactly "..." matches any number of lines. */
export function same(want, got) {
  if (want === got) return true;
  const p = want.split('\n');
  if (!p.includes('...')) return false;
  const t = got === '' ? [] : got.split('\n');
  const memo = new Map();
  const rec = (i, j) => {
    const k = i * 100000 + j;
    if (memo.has(k)) return memo.get(k);
    let r;
    if (i === p.length) r = j === t.length;
    else if (p[i] === '...') r = rec(i + 1, j) || (j < t.length && rec(i, j + 1));
    else r = j < t.length && p[i] === t[j] && rec(i + 1, j + 1);
    memo.set(k, r);
    return r;
  };
  return rec(0, 0);
}

// ---------------------------------------------------------------- docker helpers

function dockerAsync(args, { input = null, timeout = 0 } = {}) {
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let done = false;
    const p = spawn('docker', args, { windowsHide: true });
    const finish = (extra) => { if (done) return; done = true; clearTimeout(timer); resolve({ out, err, ...extra }); };
    const timer = timeout ? setTimeout(() => { p.kill(); finish({ timedOut: true, code: null }); }, timeout) : null;
    p.stdout.on('data', (d) => { out += d; if (out.length > 400000) { p.kill(); finish({ tooLong: true, code: null }); } });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => finish({ spawnError: e.message, code: null }));
    p.on('close', (code) => finish({ code }));
    if (input !== null) p.stdin.end(input); else p.stdin.end();
  });
}
const dockerSync = (args, opts = {}) => spawnSync('docker', args, { encoding: 'utf8', windowsHide: true, timeout: 600000, ...opts });
const imageId = (tag) => { const r = dockerSync(['image', 'inspect', '-f', '{{.Id}}', tag]); return r.status === 0 ? r.stdout.trim() : null; };
function pull(tag) {
  if (imageId(tag)) return imageId(tag);
  process.stderr.write(`Pulling ${tag} (first time only, needs the internet)...\n`);
  const r = dockerSync(['pull', '-q', tag]);
  if (r.status !== 0) throw new Error(`could not pull ${tag}: ${(r.stderr || '').trim().slice(-300)}`);
  return imageId(tag);
}

let dockerState = null;
/** { ok, why }: is Docker installed and running? */
export function devopsAvailable() {
  if (dockerState) return dockerState;
  const r = dockerSync(['info', '--format', '{{.ServerVersion}}'], { timeout: 30000 });
  if (r.error) dockerState = { ok: false, why: 'Docker is not installed. DevOps items are checked with the real tools in Docker: install Docker Desktop (or Docker Engine) and start it.' };
  else if (r.status !== 0) dockerState = { ok: false, why: 'Docker is installed but not running. Start Docker Desktop and run the check again.' };
  else dockerState = { ok: true };
  return dockerState;
}

// Everything this run starts carries LABEL and a known name, so it can be removed even after a crash or Ctrl+C.
const started = new Set();
function cleanupAll() {
  for (const name of started) dockerSync(['rm', '-f', name], { timeout: 60000 });
  started.clear();
}
let hooked = false;
function hookCleanup() {
  if (hooked) return;
  hooked = true;
  process.on('exit', cleanupAll);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { cleanupAll(); process.exit(130); });
}
/** Remove containers left by a check that crashed (they all carry LABEL). */
function removeLeftovers() {
  const r = dockerSync(['ps', '-aq', '--filter', `label=${LABEL}`]);
  const ids = (r.stdout || '').split(/\s+/).filter(Boolean);
  if (ids.length) dockerSync(['rm', '-f', ...ids]);
}

// ---------------------------------------------------------------- the script one run executes

const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/**
 * POSIX sh script: write the files, cd into the working folder, run setup silently, then the commands and the check
 * commands with markers between them (the same markers as tools/linuxrun.mjs, so its parseRun reads the output).
 */
export function buildScript({ wd, files = {}, prelude = [], setup = [], commands = [], check = [], stopOnFail = false }) {
  const L = ['exec </dev/null', 'exec 2>&1', ...prelude, `mkdir -p ${q(wd)} && cd ${q(wd)} || exit 1`];
  for (const [name, text] of Object.entries(files)) {
    const b64 = Buffer.from(String(text).replace(/\n?$/, '\n')).toString('base64');
    L.push(`mkdir -p "$(dirname ${q(name)})" && printf %s ${q(b64)} | base64 -d > ${q(name)} || exit 1`);
  }
  L.push(`M=$(printf '\\036')`, '__keep() { return "$1"; }', '__s=0');
  if (setup.length) {
    L.push('exec 3>&1 4>&2', 'exec >/dev/null 2>&1');
    setup.forEach((c, i) => {
      L.push(c, `__r=$?; if [ $__r -ne 0 ]; then exec 1>&3 2>&4; printf '%sSETUP ${i}:%d%s\\n' "$M" $__r "$M"; exit 0; fi`);
    });
    L.push('exec 1>&3 2>&4 3>&- 4>&-');
  }
  const block = (tag, list) => list.forEach((c, i) => {
    L.push(`printf '%s${tag}S${i}%s\\n' "$M" "$M"; __keep "$__s"`, c, `__s=$?; printf '\\n%s${tag}E${i}:%d%s\\n' "$M" "$__s" "$M"`);
    if (stopOnFail) L.push(`if [ $__s -ne 0 ]; then printf '%sDONE%s\\n' "$M" "$M"; exit 0; fi`);
  });
  block('', commands);
  block('C', check);
  L.push(`printf '%sDONE%s\\n' "$M" "$M"`);
  return `${L.join('\n')}\n`;
}

// ---------------------------------------------------------------- sessions (one per environment and check)

const runId = `${process.pid}-${randomBytes(3).toString('hex')}`;
let jobSeq = 0;
const sessions = {};

async function waitFor(fn, seconds, what) {
  for (let i = 0; i < seconds; i++) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${what} did not become ready within ${seconds} seconds`);
}

const execScript = (container, script, timeout) => dockerAsync(['exec', '-i', container, 'sh', '-c', 'f=$(mktemp); cat > "$f"; sh "$f"; rm -f "$f"'], { input: script, timeout });

const SESSION = {
  async docker() {
    pull(IMAGES.dind);
    dockerSync(['rm', '-f', NAME.dind]);
    const r = dockerSync(['run', '-d', '--privileged', '--name', NAME.dind, '--label', LABEL, '--hostname', 'lab', '-e', 'DOCKER_TLS_CERTDIR=', '-v', `${VOL.dind}:/var/lib/docker`, IMAGES.dind]);
    if (r.status !== 0) throw new Error(`could not start the private Docker daemon: ${r.stderr}`);
    started.add(NAME.dind);
    await waitFor(async () => (await dockerAsync(['exec', NAME.dind, 'docker', 'info'], { timeout: 10000 })).code === 0, 90, 'the private Docker daemon');
    const base = DOCKER_BASE_IMAGES.join(' ');
    const reset = [
      'ids=$(docker ps -aq); [ -n "$ids" ] && docker rm -f $ids >/dev/null 2>&1',
      'docker network prune -f >/dev/null 2>&1',
      'docker volume prune -af >/dev/null 2>&1',
      `docker images --format '{{.Repository}}:{{.Tag}}' | while read r; do case " ${base} " in *" $r "*) ;; *) docker rmi -f "$r" >/dev/null 2>&1;; esac; done`,
      'docker image prune -f >/dev/null 2>&1',
      'docker builder prune -af >/dev/null 2>&1',
      `for b in ${base}; do docker image inspect "$b" >/dev/null 2>&1 || docker pull -q "$b" >/dev/null 2>&1 || echo "MISSING $b"; done`,
      `rm -rf ${HOME} /work; mkdir -p ${HOME}`,
    ].join('\n');
    const first = await execScript(NAME.dind, reset, 900000);
    if (/MISSING/.test(first.out)) throw new Error(`could not pull the base images into the private daemon (needs the internet the first time): ${first.out.trim()}`);
    return {
      key: [IMAGES.dind, base],
      async run(job) {
        await execScript(NAME.dind, reset, 300000);
        const script = buildScript({ wd: `${HOME}/${job.dir}`, files: job.files, setup: job.setup, commands: job.commands, check: job.check });
        const r = await execScript(NAME.dind, script, TIMEOUT.docker);
        if (r.timedOut) { dockerSync(['restart', NAME.dind]); await waitFor(async () => (await dockerAsync(['exec', NAME.dind, 'docker', 'info'], { timeout: 10000 })).code === 0, 90, 'the private Docker daemon'); }
        return r;
      },
      end() { dockerSync(['rm', '-f', NAME.dind]); started.delete(NAME.dind); },
    };
  },

  async k8s() {
    pull(IMAGES.k3s);
    dockerSync(['rm', '-f', NAME.k3s]);
    const r = dockerSync(['run', '-d', '--privileged', '--name', NAME.k3s, '--label', LABEL, '--hostname', 'lab', '--tmpfs', '/run', '--tmpfs', '/var/run',
      '-v', `${VOL.k3s}:/var/lib/rancher/k3s`, IMAGES.k3s, 'server', '--disable=traefik', '--disable=metrics-server', '--disable=servicelb', '--write-kubeconfig-mode=644']);
    if (r.status !== 0) throw new Error(`could not start the Kubernetes cluster: ${r.stderr}`);
    started.add(NAME.k3s);
    const kc = (args, timeout = 20000) => dockerAsync(['exec', NAME.k3s, 'kubectl', ...args], { timeout });
    await waitFor(async () => / Ready /.test((await kc(['get', 'nodes'])).out || ''), 180, 'the Kubernetes node');
    await waitFor(async () => (await kc(['-n', 'kube-system', 'rollout', 'status', 'deployment/coredns', '--timeout=5s'])).code === 0, 180, 'the cluster DNS');
    for (const img of K8S_IMAGES) {
      const p = await dockerAsync(['exec', NAME.k3s, 'crictl', 'pull', `docker.io/library/${img}`], { timeout: 600000 });
      if (p.code !== 0) throw new Error(`the cluster could not pull ${img} (needs the internet the first time): ${p.err || p.out}`);
    }
    const old = ((await kc(['get', 'ns', '-o', 'name'])).out || '').split('\n').map((l) => l.replace('namespace/', '')).filter((n) => /^lab-/.test(n));
    if (old.length) await kc(['delete', 'ns', '--wait=false', ...old]);
    const kubeconfig = (await dockerAsync(['exec', NAME.k3s, 'cat', '/etc/rancher/k3s/k3s.yaml'])).out;
    return {
      key: [IMAGES.k3s, K8S_IMAGES],
      async run(job) {
        const ns = `lab-${runId.split('-')[1]}-${++jobSeq}`;
        const prelude = [
          `export HOME=${HOME}`, `mkdir -p ${HOME}/.kube`,
          `printf %s ${q(Buffer.from(kubeconfig).toString('base64'))} | base64 -d > ${HOME}/.kube/config`,
          `kubectl create namespace ${ns} >/dev/null || exit 1`,
          `kubectl config set-context --current --namespace=${ns} >/dev/null || exit 1`,
        ];
        const name = `codelab-devops-job-${runId}-${jobSeq}`;
        started.add(name);
        const script = buildScript({ wd: `${HOME}/${job.dir}`, files: job.files, prelude, setup: job.setup, commands: job.commands, check: job.check });
        const r = await dockerAsync(['run', '--rm', '-i', '--name', name, '--label', LABEL, '--network', `container:${NAME.k3s}`, '--entrypoint', 'sh', IMAGES.k3s, '-c', 'cat > /tmp/s.sh; exec sh /tmp/s.sh'], { input: script, timeout: TIMEOUT.k8s });
        if (r.timedOut) dockerSync(['rm', '-f', name]);
        started.delete(name);
        kc(['delete', 'namespace', ns, '--wait=false'], 30000);
        // The namespace is private to this run; a learner works in `default`.
        r.out = r.out.split(ns).join('default');
        return r;
      },
      end() { dockerSync(['rm', '-f', NAME.k3s]); started.delete(NAME.k3s); },
    };
  },

  async terraform() {
    pull(IMAGES.terraform);
    // Providers for runs that do not show `terraform init`: a local mirror, so those runs work offline.
    const want = Object.entries(TF_PROVIDERS).map(([n, v]) => `${n}=${v}`).join(',');
    const marker = `/mirror/.ready-${createHash('sha256').update(want).digest('hex').slice(0, 12)}`;
    const has = dockerSync(['run', '--rm', '--label', LABEL, '-v', `${VOL.tf}:/mirror`, '--entrypoint', 'sh', IMAGES.terraform, '-c', `test -f ${marker}`]);
    if (has.status !== 0) {
      process.stderr.write('Downloading the Terraform providers into a local mirror (first time only, needs the internet)...\n');
      const tf = `terraform {\n  required_providers {\n${Object.entries(TF_PROVIDERS).map(([n, v]) => `    ${n} = {\n      source  = "hashicorp/${n}"\n      version = "${v}"\n    }\n`).join('')}  }\n}\n`;
      const cli = 'provider_installation {\n  filesystem_mirror {\n    path = "/mirror"\n  }\n}\n';
      const script = `set -e\nmkdir -p /w && cd /w\nprintf %s ${q(Buffer.from(tf).toString('base64'))} | base64 -d > main.tf\nterraform providers mirror /mirror >/dev/null\nprintf %s ${q(Buffer.from(cli).toString('base64'))} | base64 -d > /mirror/cli.tfrc\ntouch ${marker}\n`;
      const r = await dockerAsync(['run', '--rm', '-i', '--label', LABEL, '-v', `${VOL.tf}:/mirror`, '--entrypoint', 'sh', IMAGES.terraform, '-c', 'cat > /tmp/s.sh; sh /tmp/s.sh 2>&1'], { input: script, timeout: 600000 });
      if (r.code !== 0) throw new Error(`could not download the Terraform providers: ${r.out.slice(-400)}`);
    }
    return {
      key: [IMAGES.terraform, TF_PROVIDERS],
      async run(job) {
        // `terraform init` in the shown commands talks to the real registry, so its output is exactly what a learner
        // sees ("signed by HashiCorp"). Otherwise init (in setup) uses the offline mirror and the run has no network.
        const online = job.commands.some((c) => /\bterraform\b.*\binit\b/.test(c));
        const prelude = [`export HOME=${HOME}`, 'export CHECKPOINT_DISABLE=1', ...(online ? [] : ['export TF_CLI_CONFIG_FILE=/mirror/cli.tfrc'])];
        const name = `codelab-devops-job-${runId}-${++jobSeq}`;
        started.add(name);
        const script = buildScript({ wd: `${HOME}/${job.dir}`, files: job.files, prelude, setup: job.setup, commands: job.commands, check: job.check });
        const r = await dockerAsync(['run', '--rm', '-i', '--name', name, '--label', LABEL, ...(online ? [] : ['--network', 'none']), '-v', `${VOL.tf}:/mirror:ro`, '--entrypoint', 'sh', IMAGES.terraform, '-c', 'cat > /tmp/s.sh; exec sh /tmp/s.sh'], { input: script, timeout: TIMEOUT.terraform });
        if (r.timedOut) dockerSync(['rm', '-f', name]);
        started.delete(name);
        return r;
      },
      end() {},
    };
  },

  async ci() {
    pull(IMAGES.yq);
    pull(IMAGES.ciBase);
    const dockerfile = readFileSync(path.join(HERE, 'devops', 'ci.Dockerfile'), 'utf8');
    const tag = `codelab-devops-ci:${createHash('sha256').update(dockerfile).digest('hex').slice(0, 12)}`;
    if (!imageId(tag)) {
      process.stderr.write(`Building the CI runner image ${tag} (first time only, needs the internet)...\n`);
      const b = dockerSync(['build', '-q', '-t', tag, '-f', path.join(HERE, 'devops', 'ci.Dockerfile'), path.join(HERE, 'devops')]);
      if (b.status !== 0) throw new Error(`could not build the CI runner image: ${(b.stderr || '').slice(-400)}`);
    }
    return {
      key: [IMAGES.yq, imageId(tag)],
      async run(job) {
        const y = await dockerAsync(['run', '--rm', '-i', '--network', 'none', '--label', LABEL, IMAGES.yq, '-o=json', '.'], { input: job.files[job.workflow], timeout: 60000 });
        if (y.code !== 0) return { parsed: null, parseError: (y.err || y.out).trim().replace(/^Error: /, '') };
        let wf;
        try { wf = JSON.parse(y.out); } catch (e) { return { parseError: `not a mapping: ${e.message}` }; }
        const plan = planWorkflow(wf);
        if (plan.errors.length) return { unsupported: plan.errors };
        const results = [];
        const failed = new Set();
        for (const j of plan.jobs) {
          if (j.needs.some((n) => failed.has(n) || !plan.jobs.find((x) => x.id === n))) { failed.add(j.id); j.steps.forEach(() => results.push({ out: '', code: null })); continue; }
          const name = `codelab-devops-job-${runId}-${++jobSeq}`;
          started.add(name);
          const script = buildScript({ wd: '/home/runner/work/app/app', files: job.files, prelude: j.prelude, commands: j.steps, stopOnFail: true });
          const r = await dockerAsync(['run', '--rm', '-i', '--name', name, '--label', LABEL, '--network', 'none', '--entrypoint', 'sh', tag, '-c', 'cat > /tmp/s.sh; exec sh /tmp/s.sh'], { input: script, timeout: TIMEOUT.ci });
          if (r.timedOut) dockerSync(['rm', '-f', name]);
          started.delete(name);
          if (r.timedOut || r.spawnError) return { timedOut: !!r.timedOut, spawnError: r.spawnError || null };
          const parsed = parseRun(r.out, { commands: j.steps });
          if (!parsed.finished) return { notFinished: true };
          parsed.cmds.forEach((c) => results.push(c));
          if (parsed.cmds.some((c) => c.code !== 0)) failed.add(j.id);
        }
        return { cmds: results, stepNames: plan.jobs.flatMap((j) => j.names) };
      },
      end() {},
    };
  },
};

/** Turn a parsed workflow into jobs of shell commands, or say which feature cannot be checked. */
export function planWorkflow(wf) {
  const errors = [];
  const jobs = [];
  if (!wf || typeof wf !== 'object' || Array.isArray(wf)) return { errors: ['the workflow is not a YAML mapping'], jobs };
  if (!('on' in wf)) errors.push('the workflow has no "on:" (what starts it)');
  if (!wf.jobs || typeof wf.jobs !== 'object') return { errors: [...errors, 'the workflow has no "jobs:"'], jobs };
  const str = (v) => (v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));
  const envLines = (env, where) => Object.entries(env || {}).map(([k, v]) => {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) errors.push(`${where}: env name ${JSON.stringify(k)} is not valid`);
    return `export ${k}=${q(typeof v === 'string' ? v : str(v))}`;
  });
  if (/\$\{\{/.test(JSON.stringify(wf))) errors.push('the workflow uses ${{ }} expressions: they are evaluated by GitHub, not by bash, and cannot be checked. Show such a workflow with norun: true and no output');
  for (const key of ['defaults', 'concurrency', 'permissions']) if (wf[key] !== undefined && key === 'defaults') errors.push('"defaults:" cannot be checked');
  const ids = Object.keys(wf.jobs);
  for (const id of ids) {
    const job = wf.jobs[id] || {};
    const where = `job "${id}"`;
    for (const k of Object.keys(job)) if (!['runs-on', 'steps', 'needs', 'env', 'name', 'timeout-minutes', 'permissions'].includes(k)) errors.push(`${where}: "${k}:" cannot be checked (supported: runs-on, steps, needs, env, name, timeout-minutes)`);
    if (!/^ubuntu-(latest|24\.04)$/.test(str(job['runs-on']))) errors.push(`${where}: runs-on must be ubuntu-latest or ubuntu-24.04 (the checker runs Ubuntu 24.04)`);
    if (!Array.isArray(job.steps) || !job.steps.length) { errors.push(`${where} has no steps`); continue; }
    const steps = [];
    const names = [];
    job.steps.forEach((st, i) => {
      const w = `${where} step ${i + 1}`;
      if (!st || typeof st !== 'object') { errors.push(`${w} is not a mapping`); return; }
      for (const k of Object.keys(st)) if (!['name', 'run', 'uses', 'with', 'env', 'working-directory', 'shell', 'id'].includes(k)) errors.push(`${w}: "${k}:" cannot be checked`);
      if (st.uses !== undefined) {
        if (!/^actions\/checkout@v\d+$/.test(str(st.uses))) errors.push(`${w}: "uses: ${str(st.uses)}" cannot be run by the checker (only actions/checkout, whose job is already done: the files are there)`);
        if (st.run !== undefined) errors.push(`${w} has both uses and run`);
        return;
      }
      if (typeof st.run !== 'string') { errors.push(`${w} needs "run:" (a shell command) or "uses:"`); return; }
      if (st.shell !== undefined && st.shell !== 'bash') errors.push(`${w}: only shell: bash can be checked`);
      const cd = st['working-directory'] !== undefined ? `cd ${q(str(st['working-directory']))} && ` : '';
      steps.push(`( ${envLines(st.env, w).map((l) => `${l}; `).join('')}${cd}bash --noprofile --norc -eo pipefail -c ${q(st.run)} )`);
      names.push(st.name || st.run.split('\n')[0]);
    });
    const needs = [].concat(job.needs || []).map(String);
    for (const n of needs) if (!ids.includes(n)) errors.push(`${where} needs "${n}", which is not a job`);
    jobs.push({ id, needs, steps, names, prelude: ['export CI=true GITHUB_ACTIONS=true', ...envLines(wf.env, 'workflow'), ...envLines(job.env, where)] });
  }
  // Run jobs in an order that respects needs (YAML order otherwise).
  const ordered = [];
  const seen = new Set();
  const visit = (j, stack = []) => {
    if (seen.has(j.id)) return;
    if (stack.includes(j.id)) { errors.push(`jobs need each other in a circle: ${[...stack, j.id].join(' -> ')}`); return; }
    for (const n of j.needs) { const d = jobs.find((x) => x.id === n); if (d) visit(d, [...stack, j.id]); }
    seen.add(j.id);
    ordered.push(j);
  };
  jobs.forEach((j) => visit(j));
  return { errors, jobs: ordered };
}

// ---------------------------------------------------------------- running jobs (cached)

const imageKeys = {};
const keyOf = (job, sessionKey) => createHash('sha256').update(JSON.stringify([CACHE_VERSION, job.env, sessionKey, job.dir, job.files, job.setup, job.commands, job.check, job.workflow || null])).digest('hex');
function cacheGet(key) { if (NOCACHE) return null; try { return JSON.parse(readFileSync(path.join(CACHE_DIR, `${key}.json`), 'utf8')); } catch { return null; } }
function cachePut(key, value) { try { mkdirSync(CACHE_DIR, { recursive: true }); writeFileSync(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(value)); } catch { /* ignore */ } }

/** Turn a raw run into { cmds, check, setupFail, finished, ... } like tools/linuxrun.mjs. */
function toResult(job, r) {
  if (job.env === 'ci') {
    if (r.parseError || r.unsupported || r.timedOut || r.spawnError || r.notFinished) return { cmds: [], check: [], finished: !r.timedOut && !r.notFinished, parseError: r.parseError || null, unsupported: r.unsupported || null, timedOut: !!r.timedOut, spawnError: r.spawnError || null };
    return { cmds: r.cmds, check: [], finished: true, stepNames: r.stepNames };
  }
  return { ...parseRun(r.out, job), timedOut: !!r.timedOut, tooLong: !!r.tooLong, spawnError: r.spawnError || null };
}

/** Run jobs ({ env, dir, files, setup, commands, check, workflow }); returns results in the same order. */
export async function runJobs(jobs, { onProgress } = {}) {
  const results = new Array(jobs.length);
  const byEnv = {};
  jobs.forEach((j, i) => { (byEnv[j.env] ||= []).push(i); });
  let finished = 0;
  const total = jobs.length;
  for (const env of Object.keys(byEnv)) {
    // The cache key includes the exact images, so a new image version re-runs everything.
    const sessionKey = imageKeys[env] ||= JSON.stringify(sessionImageKey(env));
    const todo = new Map();
    for (const i of byEnv[env]) {
      const k = keyOf(jobs[i], sessionKey);
      const hit = cacheGet(k);
      if (hit) { results[i] = hit; finished++; continue; }
      if (!todo.has(k)) todo.set(k, []);
      todo.get(k).push(i);
    }
    if (onProgress) onProgress(finished, total);
    if (!todo.size) continue;
    hookCleanup();
    if (!sessions[env]) { removeLeftovers(); sessions[env] = await SESSION[env](); }
    const s = sessions[env];
    const list = [...todo];
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const [k, idx] = list[next++];
        const job = jobs[idx[0]];
        const res = toResult(job, await s.run(job));
        if (!res.timedOut && !res.spawnError) cachePut(k, res);
        idx.forEach((i) => { results[i] = res; });
        finished += idx.length;
        if (onProgress) onProgress(finished, total);
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY[env], list.length) }, worker));
  }
  return results;
}

function sessionImageKey(env) {
  if (env === 'docker') return [imageId(IMAGES.dind) || IMAGES.dind, DOCKER_BASE_IMAGES];
  if (env === 'k8s') return [imageId(IMAGES.k3s) || IMAGES.k3s, K8S_IMAGES];
  if (env === 'terraform') return [imageId(IMAGES.terraform) || IMAGES.terraform, TF_PROVIDERS];
  const dockerfile = readFileSync(path.join(HERE, 'devops', 'ci.Dockerfile'), 'utf8');
  return [imageId(IMAGES.yq) || IMAGES.yq, dockerfile];
}

/** Stop the cluster and the private Docker daemon (the cache volumes stay). */
export function endSessions() {
  for (const env of Object.keys(sessions)) { sessions[env].end(); delete sessions[env]; }
}

// ---------------------------------------------------------------- planning the checks of one item

const lines = (v) => (Array.isArray(v) ? v.join('\n') : v);
const short = (s) => JSON.stringify(s.length > 300 ? `${s.slice(0, 300)}...` : s);
const LABELS = { docker: 'real Docker', k8s: 'real Kubernetes', terraform: 'real Terraform', ci: 'the real workflow run' };

/** Commands whose output in a terminal is animated progress, different from what the checker sees without one. */
function progressProblem(cmd) {
  const c = String(cmd);
  if (/\bdocker\b.*\s(?:-it|-ti|--tty|-t)\b/.test(c) && /\bdocker\s+(?:run|exec)\b/.test(c)) return `"${c}": -t / -it needs a terminal, which the checker (and the practice window) does not have. Describe interactive use in text`;
  if (/\bdocker\s+(?:image\s+)?build\b|\bdocker\s+buildx\s+build\b/.test(c) && !/\s(?:-q|--quiet|--progress[= ](?:plain|quiet))\b/.test(c)) return `"${c}": in a terminal docker build shows animated progress. Add -q (prints the image id) or --progress=plain, or show its output as "..."`;
  if (/\bdocker\s+(?:image\s+)?pull\b/.test(c) && !/\s(?:-q|--quiet)\b/.test(c)) return `"${c}": in a terminal docker pull shows animated progress. Add -q, or show its output as "..."`;
  if (/\bdocker\s+compose\b.*\b(?:up|down|build|pull|create|start|stop|restart|rm|run)\b/.test(c) && !/--progress[= ]quiet\b|\s(?:-q|--quiet)\b/.test(c)) return `"${c}": in a terminal docker compose shows animated progress and the order of its lines changes from run to run. Show its output as "..." (or add --progress quiet)`;
  return null;
}

/**
 * planItem(item, kind, env) -> { jobs: [job], judge(results) -> [{ level, msg }] }
 * kind: 'teach' | 'mcq' | 'worked' | 'predict' | 'fill' | 'order' | 'spot' | 'program'
 */
export function planItem(raw, kind, env) {
  const item = { ...raw };
  for (const k of ['code', 'output', 'answer', 'expect', 'fix']) if (k in item) item[k] = lines(item[k]);
  if (Array.isArray(item.options)) item.options = item.options.map((o) => (typeof o === 'string' || Array.isArray(o) ? lines(o) : o));
  const E = (msg) => ({ level: 'error', msg });
  const W = (msg) => ({ level: 'warn', msg });
  const N = (s) => norm(env, s);
  const REAL = LABELS[env];
  const pre = [];
  const none = (problems) => ({ jobs: [], judge: () => problems });
  if (!ENVS.includes(env)) return none([E(`unknown env "${env}" (use linux, ${ENVS.join(', ')})`)]);

  const files = {};
  if (item.files !== undefined) {
    if (!item.files || typeof item.files !== 'object' || Array.isArray(item.files)) pre.push(E('"files" must be an object: { "file name": [lines] }'));
    else for (const [name, text] of Object.entries(item.files)) {
      if (!/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(name) || name.split('/').includes('..')) pre.push(E(`file name ${JSON.stringify(name)} must be a relative path of letters, digits, . _ - and /`));
      files[name] = lines(text);
    }
  }
  const ci = env === 'ci';
  const fileName = item.file || (ci ? '.github/workflows/ci.yml' : null);
  const fileMode = !!fileName;
  const run = [].concat(item.run || []);
  const setup = [].concat(item.setup || []);
  const check = [].concat(item.check || []);
  const dir = item.dir || 'app';
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(dir)) pre.push(E('"dir" must be a lowercase folder name'));
  if (ci && (setup.length || check.length || run.length)) pre.push(E('CI items have no setup, check or run: the workflow\'s steps are what runs'));
  if (fileMode && !ci && item.file in files) pre.push(E(`"${item.file}" is both "file" (the code) and in "files"`));
  if (check.length && !['fill', 'order', 'spot'].includes(kind)) pre.push(E('"check" is only for fill, order and spot items'));
  if (item.gitSetup || item.shell) pre.push(E('DevOps items do not use "shell" or "gitSetup" (hidden commands go in "setup")'));
  for (const c of [...run, ...(fileMode ? [] : [])]) { const p = progressProblem(c); if (p) pre.push(E(p)); }
  if (env === 'terraform') {
    for (const [name, text] of Object.entries({ ...files, ...(fileMode ? { [fileName]: item.code || (item.lines || []).join('\n') } : {}) })) {
      if (!/\.tf$/.test(name)) continue;
      for (const m of String(text).matchAll(/version\s*=\s*"([^"]*)"/g)) if (!/^\d+\.\d+\.\d+$/.test(m[1])) pre.push(E(`${name}: provider version "${m[1]}" must be an exact version (for example "${TF_PROVIDERS.local}") so the output never changes`));
    }
  }
  const job = (text) => {
    if (ci) return { env, dir, files: { ...files, [fileName]: text }, setup: [], commands: [], check: [], workflow: fileName };
    if (fileMode) return { env, dir, files: { ...files, [fileName]: text }, setup, commands: run, check };
    return { env, dir, files, setup, commands: toCommands(text), check };
  };
  const shownProgress = (cmd, expect) => { const p = progressProblem(cmd); return p && !(expect.length === 1 && expect[0] === '...') && expect.some((l) => l.trim()) ? E(p) : null; };

  const runProblems = (r, label) => {
    if (r.spawnError) return [`${label}: could not start Docker: ${r.spawnError}`];
    if (r.parseError) return [`${label}: the workflow is not valid YAML: ${r.parseError}`];
    if (r.unsupported) return r.unsupported.map((u) => `${label}: ${u}`);
    if (r.setupFail) return [`${label}: setup command ${r.setupFail.index + 1} failed (exit status ${r.setupFail.code}): ${r.setupFail.cmd}`];
    if (r.timedOut) return [`${label}: the commands did not finish within ${TIMEOUT[env] / 1000} seconds`];
    if (r.tooLong) return [`${label}: the commands printed far too much`];
    if (!r.finished) return [`${label}: the shell stopped before the last command (does a command run "exit"?)`];
    return [];
  };
  const combined = (cmds) => (cmds || []).map((c) => N(c.out)).filter((s) => s !== '').join('\n');
  const signature = (r) => JSON.stringify([r.parseError || null, combined(r.cmds), (r.cmds || []).map((c) => c.code), combined(r.check), (r.check || []).map((c) => c.code)]);
  const failing = (r) => !!r.parseError || (r.cmds || []).some((c) => c.code !== 0);
  const resultProblems = (r, label, expected, allowFail) => {
    const p = runProblems(r, label);
    if (p.length) return p.map(E);
    const out = [];
    if (!allowFail) r.cmds.forEach((c, i) => { if (c.code !== 0) out.push(E(`${label}: ${ci ? `step "${(r.stepNames || [])[i] || i + 1}"` : `command ${i + 1}`} ${c.code === null ? 'did not run (an earlier step failed)' : `fails (exit status ${c.code}): ${short(N(c.out))}`}`)); });
    if (expected !== undefined && !same(N(expected), combined(r.cmds))) out.push(E(`${label}: output differs from ${REAL}.\n      stated: ${short(N(expected))}\n      real:   ${short(combined(r.cmds))}`));
    return out;
  };

  if (kind === 'program') {
    if (item.output === undefined) pre.push(E('a guided step needs "output": what the commands print together'));
    return { jobs: [job(item.code)], judge: ([a]) => [...pre, ...resultProblems(a, 'program', item.output)] };
  }

  if (kind === 'teach' || kind === 'mcq' || kind === 'worked') {
    if (item.code === undefined) return none(pre);
    if (fileMode) {
      if (item.norun) return none(pre);
      if (!ci && !run.length) return none(item.output !== undefined ? [...pre, E('"output" needs "run": the commands that print it')] : pre);
      return {
        jobs: [job(item.code)],
        judge: ([a]) => {
          const p = [...pre, ...resultProblems(a, 'run', item.output, !!item.error)];
          if (item.error && !p.length && !failing(a)) p.push(E('the item says "error" but nothing fails'));
          if (item.output === undefined && !runProblems(a, '').length && combined(a.cmds) !== '' && kind !== 'mcq') p.push(E(`the commands print ${short(combined(a.cmds))} but the item has no "output"`));
          return p;
        },
      };
    }
    const steps = parseTranscript(item.code);
    if (!steps.length) return none(item.norun ? pre : [...pre, E('code has no "$ " command. Show a transcript, or add norun: true for display-only text such as the contents of a file (better: put files in "files")')]);
    if (item.norun) return none([...pre, E('a transcript with "$ " commands is always checked: remove norun')]);
    steps.forEach((s) => { const p = shownProgress(s.cmd, s.expect); if (p) pre.push(p); });
    return {
      jobs: [job(steps.map((s) => s.cmd).join('\n'))],
      judge: ([a]) => {
        const p = [...pre, ...runProblems(a, 'transcript').map(E)];
        if (p.length) return p;
        steps.forEach((s, i) => {
          const want = N(s.expect.join('\n'));
          const got = N(a.cmds[i].out);
          if (!same(want, got)) p.push(E(`output of "${s.cmd}" differs from ${REAL}.\n      shown: ${short(want)}\n      real:  ${short(got)}`));
        });
        return p;
      },
    };
  }

  if (kind === 'predict') {
    if (fileMode) {
      if (!ci && !run.length) return none([...pre, E('a predict item in file mode needs "run": the commands whose output is the answer')]);
      return {
        jobs: [job(item.code)],
        judge: ([a]) => {
          const p = [...pre, ...runProblems(a, 'predict').map(E)];
          if (p.length) return p;
          const real = combined(a.cmds);
          if (real === '') p.push(E('the commands print nothing, so there is nothing to predict'));
          if (!same(N(item.answer), real)) p.push(E(`answer differs from ${REAL}.\n      answer: ${short(N(item.answer))}\n      real:   ${short(real)}`));
          for (const o of item.options || []) if (same(N(o), real)) p.push(E(`the wrong option ${short(N(o))} is what ${REAL} prints`));
          return p;
        },
      };
    }
    const steps = parseTranscript(item.code);
    if (!steps.length) return none([...pre, E('predict code needs "$ " commands')]);
    const last = steps[steps.length - 1];
    if (last.expect.some((l) => l.trim())) pre.push(E('the last command of a predict item must not show its output (that is the answer)'));
    steps.slice(0, -1).forEach((s) => { const p = shownProgress(s.cmd, s.expect); if (p) pre.push(p); });
    { const p = progressProblem(last.cmd); if (p) pre.push(E(p)); }
    if (!item.options && /(^ |\S {2,}\S)/m.test(String(item.answer))) pre.push(E('a typed answer must not need several spaces in a row or a space at the start. Give "options", or use a command whose output has single spaces (for example --format or -o custom-columns)'));
    if (String(item.answer).split('\n').includes('...')) pre.push(E('a predict answer cannot contain "..."'));
    return {
      jobs: [job(steps.map((s) => s.cmd).join('\n'))],
      judge: ([a]) => {
        const p = [...pre, ...runProblems(a, 'predict').map(E)];
        if (p.length) return p;
        steps.slice(0, -1).forEach((s, i) => {
          const want = N(s.expect.join('\n'));
          const got = N(a.cmds[i].out);
          if (!same(want, got)) p.push(E(`output of "${s.cmd}" differs from ${REAL}.\n      shown: ${short(want)}\n      real:  ${short(got)}`));
        });
        const real = N(a.cmds[a.cmds.length - 1].out);
        if (real === '') p.push(E(`the last command "${last.cmd}" prints nothing, so there is nothing to predict`));
        if (N(item.answer) !== real) p.push(E(`answer differs from ${REAL}.\n      answer: ${short(N(item.answer))}\n      real:   ${short(real)}`));
        for (const o of item.options || []) if (N(o) === real) p.push(E(`the wrong option ${short(N(o))} is what ${REAL} prints`));
        return p;
      },
    };
  }

  if (!fileMode) {
    const cmds = kind === 'order' ? (item.lines || []) : toCommands(item.code || '');
    for (const c of cmds) { const p = progressProblem(c); if (p && !/___/.test(c)) pre.push(E(p)); }
  }

  if (kind === 'fill') {
    const n = countBlanks(item.code);
    if (!n || !Array.isArray(item.blanks) || item.blanks.length !== n) return none(pre);
    if (item.output === undefined) pre.push(E('fill needs "output": what the completed commands print together ("" if nothing, then add "check")'));
    if (fileMode && !ci && !run.length) pre.push(E('a fill item in file mode needs "run": the commands that use the file'));
    const primary = item.blanks.map((b) => [].concat(b)[0]);
    const jobs = [job(fillCode(item.code, primary))];
    const alts = [];
    item.blanks.forEach((acc, i) => [].concat(acc).slice(1).forEach((alt) => { const t = [...primary]; t[i] = alt; alts.push(t); }));
    alts.forEach((t) => jobs.push(job(fillCode(item.code, t))));
    const wrong = [];
    const bank = item.bank || [];
    for (const combo of permutations(bank.length, n, 200)) {
      const toks = combo.map((i) => bank[i]);
      if (gradeFill(item, toks).correct) continue;
      const key = JSON.stringify(toks);
      if (wrong.some((w) => w.key === key)) continue;
      wrong.push({ key, toks });
      jobs.push(job(fillCode(item.code, toks)));
    }
    return {
      jobs,
      judge: (res) => {
        const [a] = res;
        const p = [...pre, ...resultProblems(a, 'filled code', item.output, item.allowFail)];
        if (p.some((x) => x.level === 'error')) return p;
        const sig = signature(a);
        alts.forEach((t, i) => { if (signature(res[1 + i]) !== sig) p.push(E(`the accepted chips ${JSON.stringify(t)} give a different result: ${short(combined(res[1 + i].cmds))}`)); });
        wrong.forEach((w, i) => {
          const r = res[1 + alts.length + i];
          if (!runProblems(r, '').length && signature(r) === sig) p.push(E(`ambiguous: the chips ${w.key} give exactly the same result. Change a distractor, accept it in "blanks", or add a "check" that tells them apart.`));
        });
        return p;
      },
    };
  }

  if (kind === 'order') {
    const ls = item.lines || [];
    if (item.output === undefined) pre.push(E('order needs "output": what the commands print together ("" if nothing, then add "check")'));
    if (!item.strict && ls.length > 6) pre.push(E('an order item with 7 lines must be strict: true'));
    if (fileMode && !ci && !run.length) pre.push(E('an order item in file mode needs "run": the commands that use the file'));
    const jobs = [job(ls.join('\n'))];
    const alts = (item.alt || []).map((a) => a.map((i) => ls[i]));
    alts.forEach((o) => jobs.push(job(o.join('\n'))));
    const others = [];
    if (!item.strict && ls.length <= 6) {
      for (const perm of permutations(ls.length, ls.length, 720)) {
        const attempt = perm.map((i) => ls[i]);
        if (gradeOrder(item, attempt).correct) continue;
        others.push(perm);
        jobs.push(job(attempt.join('\n')));
      }
    }
    return {
      jobs,
      judge: (res) => {
        const [a] = res;
        const p = [...pre, ...resultProblems(a, 'ordered code', item.output, item.allowFail)];
        if (p.some((x) => x.level === 'error')) return p;
        const sig = signature(a);
        alts.forEach((o, i) => { if (signature(res[1 + i]) !== sig) p.push(E(`alt order ${JSON.stringify(item.alt[i])} gives a different result`)); });
        others.forEach((perm, i) => {
          const r = res[1 + alts.length + i];
          if (!runProblems(r, '').length && signature(r) === sig) p.push(E(`ambiguous: the order ${JSON.stringify(perm)} gives exactly the same result. Add it to "alt", set strict: true, or change the lines.`));
        });
        return p;
      },
    };
  }

  if (kind === 'spot') {
    const ls = String(item.code).split('\n');
    if (!fileMode && toCommands(item.code).length !== ls.length) pre.push(E('spot code must not have empty lines'));
    if (!(item.bugLine >= 1 && item.bugLine <= ls.length) || typeof item.fix !== 'string') return none(pre);
    if (item.expect === undefined) pre.push(E('spot needs "expect": what the fixed version prints ("" if nothing, then add "check")'));
    if (item.error !== undefined && item.error !== 'shell' && item.error !== env) pre.push(E(`"error" can only be "${env}" (or "shell"): the buggy version fails`));
    if (fileMode && !ci && !run.length) pre.push(E('a spot item in file mode needs "run": the commands that use the file'));
    const fixed = ls.map((l, i) => (i === item.bugLine - 1 ? (fileMode ? item.fix : item.fix.replace(/^\$ /, '')) : l));
    return {
      jobs: [job(fixed.join('\n')), job(ls.join('\n'))],
      judge: ([a, bug]) => {
        const p = [...pre, ...resultProblems(a, 'fixed version', item.expect, item.allowFail)];
        if (p.some((x) => x.level === 'error')) return p;
        if (bug.spawnError || bug.timedOut || bug.unsupported) return [...p, ...runProblems(bug, 'buggy version').map(E)];
        if (signature(bug) === signature(a)) p.push(E('the buggy version gives exactly the same result as the fixed one'));
        const fails = failing(bug) || !!bug.setupFail;
        if (item.error && !fails) p.push(E(`the item says error: "${item.error}" but nothing in the buggy version fails`));
        if (!item.error && fails) p.push(W(`the buggy version fails (${bug.parseError ? 'invalid YAML' : bug.setupFail ? 'a setup command fails' : 'non-zero exit status'}): add error: "${env}" so the item says so`));
        return p;
      },
    };
  }
  return none(pre);
}

function permutations(n, k, limit) {
  const out = [];
  const used = new Array(n).fill(false);
  const cur = [];
  (function rec() {
    if (out.length >= limit) return;
    if (cur.length === k) { out.push([...cur]); return; }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true; cur.push(i); rec(); cur.pop(); used[i] = false;
    }
  })();
  return out;
}

/** Check many items at once. entries: [{ item, kind, where, env }]. Returns { problems: [{ where, level, msg }], runs }. */
export async function checkItems(entries, opts = {}) {
  const plans = entries.map((e) => ({ ...e, plan: planItem(e.item, e.kind, e.env) }));
  const all = plans.flatMap((p) => p.plan.jobs);
  const problems = [];
  let results = [];
  try {
    results = all.length ? await runJobs(all, opts) : [];
  } catch (e) {
    endSessions();
    return { problems: [{ where: 'setup', level: 'error', msg: `DevOps tools: ${e.message}` }], runs: 0 };
  }
  endSessions();
  let at = 0;
  for (const p of plans) {
    const mine = results.slice(at, at + p.plan.jobs.length);
    at += p.plan.jobs.length;
    for (const x of p.plan.judge(mine)) problems.push({ where: p.where, ...x });
  }
  return { problems, runs: all.length };
}

// ---------------------------------------------------------------- command line

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args[0] === '--clean') {
    removeLeftovers();
    for (const n of Object.values(NAME)) dockerSync(['rm', '-f', n]);
    for (const v of Object.values(VOL)) dockerSync(['volume', 'rm', v]);
    const imgs = (dockerSync(['images', '--format', '{{.Repository}}:{{.Tag}}']).stdout || '').split('\n').filter((t) => t.startsWith('codelab-devops-ci:'));
    if (imgs.length) dockerSync(['rmi', ...imgs]);
    rmSync(CACHE_DIR, { recursive: true, force: true });
    console.log('Removed the DevOps check volumes, the CI image and tools/.devops-cache (pinned tool images stay; remove them with docker rmi).');
    process.exit(0);
  }
  let env = 'docker';
  let dir = 'app';
  const files = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--env') env = args[++i];
    else if (args[i] === '--dir') dir = args[++i];
    else if (args[i] === '--file') { const [n, p] = args[++i].split('='); files[n] = readFileSync(p, 'utf8').replace(/\n$/, ''); }
    else rest.push(args[i]);
  }
  if (!ENVS.includes(env)) { console.error(`--env must be one of ${ENVS.join(', ')}`); process.exit(1); }
  const av = devopsAvailable();
  if (!av.ok) { console.error(av.why); process.exit(2); }
  const cut = rest.indexOf('--');
  const setup = cut >= 0 ? rest.slice(0, cut) : [];
  const commands = cut >= 0 ? rest.slice(cut + 1) : rest;
  const wf = Object.keys(files).find((f) => f.startsWith('.github/workflows/'));
  const job = env === 'ci' ? { env, dir, files, setup: [], commands: [], check: [], workflow: wf } : { env, dir, files, setup, commands, check: [] };
  if (env === 'ci' && !wf) { console.error('give the workflow with --file .github/workflows/ci.yml=path'); process.exit(1); }
  try {
    const [r] = await runJobs([job]);
    endSessions();
    if (r.setupFail) { console.error(`setup command ${r.setupFail.index + 1} failed (exit status ${r.setupFail.code}): ${r.setupFail.cmd}`); process.exit(1); }
    if (r.parseError) { console.error(`invalid YAML: ${r.parseError}`); process.exit(1); }
    if (r.unsupported) { console.error(r.unsupported.join('\n')); process.exit(1); }
    if (r.timedOut || r.spawnError) { console.error(r.spawnError || 'timed out'); process.exit(1); }
    const clean = (s) => String(s).replace(/\r/g, '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\s+$/, '');
    r.cmds.forEach((c, i) => {
      console.log(env === 'ci' ? `--- step: ${r.stepNames[i]}` : `$ ${commands[i]}`);
      if (clean(c.out)) console.log(clean(c.out));
      if (c.code) console.log(c.code === null ? '(not run)' : `(exit status ${c.code})`);
    });
  } catch (e) {
    endSessions();
    console.error(e.message);
    process.exit(1);
  }
}
