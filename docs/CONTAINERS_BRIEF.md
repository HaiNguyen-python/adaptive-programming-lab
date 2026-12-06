# Containers and CI/CD course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, the Python notes in
section 7). Then read `docs/LINUX_BRIEF.md` (how a course shows real terminal sessions) and `docs/GIT_BRIEF.md` (how a
course mixes real-tool items with runnable model items). This brief adds what is specific to the course `containers`
(`content/containers/`, lesson ids start with `ct-`). Reference lessons for structure, tone and level of detail:
`git-first-repo` in `content/git/u1-why-version-control.js` (mixing real transcripts with model code) and
`content/dataeng/u5-orchestration-and-reliability.js` (Python models of operations ideas).

The course belongs to the field **Cloud & DevOps**, level **Professional**. Its sibling is
`cloudops` ("Cloud Infrastructure and Observability", `docs/CLOUDOPS_BRIEF.md`), which comes after this course and
reuses its example company. Learners already know:
- the Linux command line (the `linux` course: paths, `ls`, `cat`, `grep`, pipes, `>`, exit status, permissions, `sudo`,
  variables, small scripts),
- Git basics (the `git` course: commits, branches, merge, remotes, pull requests as a hosting feature),
- basic Python (variables, `if`, loops, lists, dictionaries, functions, f-strings).
Say this once in `ct-why-containers` and do not re-teach those basics; a one-line reminder is fine.

## 0. Why this syllabus (what employers expect)

Job descriptions for junior and mid-level DevOps, platform and site reliability (SRE) engineers commonly ask for: Docker
and writing good Dockerfiles; running multi-service apps locally (Docker Compose); image registries, tags and versioning;
container security basics (non-root, small images, scanning, no secrets in images); CI/CD with a pipeline tool (GitHub
Actions, GitLab CI or Jenkins); release strategies (rolling, blue-green, canary, feature flags) and rollbacks; GitOps
ideas; and enough scripting to automate checks. Certifications that juniors take (for example Docker and Kubernetes
associate exams, cloud associate exams) test the same ideas. Kubernetes, Terraform, cloud networking and observability
are in the sibling course `cloudops`, so this course stops at "an image is built, tested, scanned and released safely".

The order follows the work: use containers (unit 1), build images (unit 2), wire several containers together (unit 3),
ship images safely (unit 4), automate checks (unit 5), release (unit 6), run delivery as a team practice (unit 7),
then a capstone that does it all for one service (unit 8). Each unit ends in something a junior is asked to do in their
first months: "debug why this container exits", "make this build faster", "why is this pipeline red", "roll this back".

## 1. How the course teaches: two kinds of items

The practice window cannot run Docker or a CI system. So, like the Git course, the course teaches in two ways:

1. **Real tools, checked against the real tools.** Teach cards show real terminal sessions with `docker`,
   `docker compose` and CI workflow files; `fill`, `order`, `spot`, `predict` and `mcq` items practise them. Every
   command and every line of output a learner sees is produced by the real tool in Docker on the build machine (section 2).
2. **The ideas, as small runnable Python.** Where a small model teaches an idea better than a transcript (the build
   cache, a pipeline runner, matrix expansion, a canary decision, feature-flag bucketing, a reconcile loop, a Dockerfile
   linter), items are plain Python that runs in the practice window and is checked with real Python. These are the
   "operator's scripts" a DevOps engineer really writes, so present them that way ("a small script the team uses to...").

**Course language: `python`** (`lang: 'python'` in `content/index.js`). Python items do not repeat it. Real-tool items are
marked as in the Git course, plus the tool they run in:

```js
{ kind: 'teach', shell: true, norun: true, lang: 'shell', tool: 'docker', ... }
```

`lang: 'shell'` makes the app show the item as a terminal session and use the prompt "What does the last command
print?" for `predict`. `norun: true` stops the practice window from trying to run it. `tool` tells the verifier which
real environment replays it (section 2). **The field name `tool` and its values are a proposal: follow
`docs/VERIFY_TOOLS.md` where it differs** (see section 11).

Why Python and not JavaScript: Python is the scripting language most used in operations work (automation scripts, CI
helpers, cloud SDKs), it is what the sibling courses `dataeng` and `security` use, and the verifier requires a runnable
language for `write` tasks. Shell items cannot be `write` tasks.

Consequences of the course language (the verifier enforces them):
- Every lesson needs at least one `predict`, one `fill`, one `order` or `spot`, and one **Python `write`**. Real-tool items
  count for `predict`, `fill`, `order` and `spot`; the `write` is always a Python model.
- Python rules: `docs/DSA_BRIEF.md` section 1 and `docs/DATAENG_BRIEF.md` section 2 apply in full (Python 3.10 to 3.15
  and Pyodide 3.12 identical output; standard library only; no `random`, clocks, `input()`; never print a `set`; round
  floats; snippets at most 12 lines, 40 characters per line where possible, 64 hard). Allowed modules here: `json`,
  `math`, `re`, `collections`, `itertools`, `hashlib` (`sha256` only), `fnmatch`, `string`. Never Python's built-in
  `hash()` (it changes between runs for strings): use `hashlib.sha256`.
- The `worked` example is a Python model problem of the same kind as the lesson's `write` (a different story and
  values). A lesson whose hardest step is a tool task may instead use a tool transcript as `worked` (mark it
  `shell: true, tool: ...` like a teach card), but never one that contains a practice item's answer.

## 2. The environment real-tool items run in

**This section depends on `docs/VERIFY_TOOLS.md`** (being written by the verification author). What is fixed here is the
behaviour writers can rely on; names of fields, scripts and exact image tags follow that file. Where it disagrees with
this brief, `docs/VERIFY_TOOLS.md` wins and the course follows it.

Observed on the build machine (December 2026): the verifier uses `docker:29.10.1-dind` (Docker Engine 29.10, a fresh
daemon inside Docker) and `mikefarah/yq:4.54.3` (for YAML). Docker Compose v2+ is the `docker compose` plugin
(the build machine has Compose v5.6.1).

Each item runs in a **brand-new, empty Docker daemon and a fresh empty work folder**. Nothing carries over between items.
- **Images**: only a fixed, pre-loaded list of pinned images may appear (no network). Proposal: `alpine:3.20`,
  `busybox:1.37`, `python:3.12-alpine`, `nginx:1.27-alpine`, `registry:2`. Use exactly the tags in
  `docs/VERIFY_TOOLS.md`. Never `:latest`, never an image that is not on the list. Tags are **pinned in the verifier by
  digest**, so outputs such as `cat /etc/alpine-release` stay stable; still avoid showing patch versions of base images.
- **No network during builds and runs**: `RUN apk add ...`, `RUN pip install ...`, `docker pull` of new images and
  `docker push` to the internet cannot work. Builds use `RUN` steps that need no network (`RUN mkdir`, `RUN adduser`,
  `RUN python -m compileall -q .`, `RUN printf ... > file`). Where a lesson needs "install dependencies", show the real
  `RUN pip install -r requirements.txt` line only in a `norun` card or as display-only file text, and say in words what it
  does. (If `docs/VERIFY_TOOLS.md` offers a package mirror, follow it instead.)
- **Files**: hidden files are written into the work folder before the item (proposal: `files: { 'Dockerfile': [lines],
  'app/health.txt': ['ok'] }`). The learner cannot see hidden files: the prompt or the transcript must show them
  (`$ cat Dockerfile` is the normal way, and proves the file shown is the file used).
- **Hidden setup and checks**: `setup: [commands]` runs silently first (for example the `docker build` of an image the
  item then runs) and must succeed. `check: [commands]` (fill, order, spot) runs after the shown commands and its output
  counts, to tell apart answers that print nothing (`docker run -d`, `docker volume create`).
- Compose: every `compose.yaml` starts with `name: fernway` so container names do not depend on the folder name
  (`fernway-api-1`). Writers do not pass `-p`.
- A local registry for the registries lesson: `docker run -d -p 5000:5000 --name registry registry:2` in hidden setup,
  then `localhost:5000/fernway/api:1.4.0`. Depends on the verifier allowing it.
- CI files (`tool: 'ci'`): workflow YAML files are parsed and queried with real `yq`; nothing is "run" on a CI service.
  Pipeline behaviour is taught with Python models (unit 5).

Authors MUST try every command in the verifier's runner before writing it down (the script name is in
`docs/VERIFY_TOOLS.md`; expected shape: `node tools/<runner>.mjs --tool docker "docker run --rm alpine:3.20 echo hi"`,
commands before a lone `--` are silent setup), and copy the real output.

## 3. Item rules for real-tool items

These follow the Linux course (LINUX_BRIEF section 2) exactly, with the tool environment above.

- **Transcripts** (`teach`, `mcq` with `code`, tool `worked`): `code` is an array of lines. A line starting with `$ ` is a
  command; the lines after it up to the next command are exactly what it prints (standard output and errors together).
  Show the output of EVERY command; a command that prints nothing has no lines after it.
- **`predict`**: the **last** command's output is the `answer`; earlier commands show their real output. Wrong `options`
  are what a real misconception would produce. A typed `predict` (no options) only for answers with single spaces (no
  aligned columns). **Depends on the verifier supporting tool `predict` items** (the Git checker does not; the Linux
  checker does).
- **`fill`**: `code` lines are commands (no `$ `) with `___` blanks; `output` is what all commands print together. The
  verifier runs wrong chip combinations: keep tool fills small (1 or 2 blanks, at most 4 chips) because each run starts
  a container. A distractor must be wrong in a believable way and must not do anything harmful on a real computer
  (never `--privileged`, never `-v /:/host`, never `rm -rf`).
- **File fills and spots** (proposal, depends on the verifier): `target: 'Dockerfile'` (or `compose.yaml`, a workflow
  file) means `code` is the file's lines with blanks (fill) or with one wrong line (spot); hidden `run: [commands]` then
  build and run it and their output is compared. This is how learners practise writing Dockerfiles and compose files.
  If `docs/VERIFY_TOOLS.md` has no such form, use instead: an `mcq` whose `code` shows the file via `$ cat Dockerfile`, and
  command fills.
- **`order`**: 3 to 5 commands; set `strict: true` for every tool order (other orders are not run, which keeps
  verification fast); the verifier runs the right order and requires the stated output.
- **`spot`**: 2 to 6 commands (or file lines with `target`), one wrong; `bugLine`, `fix`, `expect`. Add `error: 'shell'`
  when the buggy version exits non-zero.
- `allowFail: true` when the right answer itself contains a failing command (for example showing `docker run` of a
  missing command to read its exit status).

## 4. Keep every output true for every learner

The verifier compares with real Docker, but a learner may use Docker Desktop on a Mac or Windows, Podman, or another
version. So show only output that is the same everywhere, and let the verifier normalise only what must differ.

**Normalised by the verifier** (proposal; confirm in `docs/VERIFY_TOOLS.md`): container ids (12 or 64 hex
characters), image ids and digests (`sha256:` plus hex), relative times (`Up 3 seconds`, `Exited (0) 2 minutes ago`,
`3 seconds ago`), build step timings (`0.1s`). Normalisation **must keep equality**: two places that show the same id in
real output must show the same id in the item, and two different ids must stay different (the registries and delivery
lessons depend on "these two tags point to the same image"). Write ids as realistic short hex (`a1b2c3d4e5f6`). Aligned
columns are compared with runs of spaces treated as one, because normalised names change the widths; still write them
aligned as the tool does.

**Never show (they differ between machines or runs; teach them in text and mcq):**
- `docker ps` / `docker compose ps` in the default table form (very wide; `PORTS` shows IPv6 lines on some hosts only:
  observed `0.0.0.0:8081->80/tcp, [::]:8081->80/tcp`). Always use `--format`, for example
  `docker ps --format '{{.Names}} {{.Status}}'` or `docker ps -a --format '{{.Names}} {{.State}}'`.
- `docker port` output (IPv4 and IPv6 lines differ by host), container IP addresses, `ping` output with times.
- Image sizes (`docker image ls` SIZE, `docker history` sizes): they differ by storage driver and platform. Compare sizes
  in words or mcq ("the multi-stage image is much smaller").
- `docker pull` and `docker build` progress output (timings, digests, the builder name, `#12` step numbers). For a build,
  use `docker build -q -t NAME . > /dev/null` or put the build in hidden setup. The build-cache lesson shows the
  verified excerpt form in section 9 (lesson `ct-build-cache`).
- `docker build -q` itself prints `sha256:` plus 64 hex characters (71 characters, over the 64 limit): do not show it.
- `docker compose up` / `down` progress lines (observed: duplicated `Creating` lines without a terminal). Use
  `docker compose --progress quiet up -d` (prints nothing, verified) or put `up` in hidden setup.
- `docker info`, `docker system df`, `docker stats`, `docker version`, `docker events`, `docker inspect` without
  `--format` (huge JSON), `docker history` without `--format`.
- Exact Docker or OCI runtime error messages (observed: the "executable file not found" error is several long lines that
  name `runc`; another runtime prints other words). Show the exit status instead:
  `docker run --rm alpine:3.20 nosuchcmd 2>/dev/null; echo $?` prints `127`, and say in words what Docker reports.
- Interactive commands: `docker run -it`, `docker exec -it`, `docker attach`, `docker login`. Describe `-it` in text.
- Real hosted CI runs, logs or web pages (cannot be verified): CI behaviour is a Python model; workflow files are real
  YAML checked by `yq`.

**Line widths**: code lines (commands and output) at most 48 characters where possible, 64 is a hard limit; at most 12
lines per block. Keep names short (`web`, `api`, `db`, `fernway/api:1.4.0`), use `--format` templates with only the
fields the lesson needs, and `| tail -n 1`, `| grep`, `| cut -c1-40` (learners know pipes from Linux) where a long
output has one interesting line.

**Waiting**: some states take a moment (health checks, `restart` policies). Show the wait honestly as a command
(`$ sleep 3`) and give the container short intervals (`--health-interval 1s`). If `docker/VERIFY_TOOLS.md` provides a
hidden "wait until" field, prefer it. Never rely on a race.

## 5. True statements: accuracy checklist

The checker proves outputs, not prose. Every claim must be true for Docker Engine 29 and Compose v2+, and modest.

Containers and images:
- A container is a normal process on the host, isolated with Linux **namespaces** (what it can see) and **cgroups** (what
  it may use). Containers share the host **kernel**; a virtual machine runs its own kernel. So a Linux container needs a
  Linux kernel: Docker Desktop on macOS and Windows runs a small Linux virtual machine (that is why
  `docker run --rm alpine:3.20 uname -s` prints `Linux` there too). Windows containers exist and are a separate topic.
- Containers are **not** a full security boundary like a virtual machine; root in a container is root on the shared
  kernel unless user namespaces are used. Hence: non-root `USER`, no `--privileged`.
- An **image** is read-only layers plus settings (command, user, env). A container adds one thin writable layer; it is
  lost when the container is removed. `docker stop` keeps it; `docker rm` (or `--rm`) deletes it.
- A tag is a movable name. `latest` is only the default tag name, not "the newest version". A **digest**
  (`@sha256:...`) names exact content and never changes.
- Docker Engine 29 can use the containerd image store; image ids and sizes shown differ between setups. Do not teach a
  number.

Running:
- `docker run` = create + start. The container's exit status becomes `docker run`'s exit status (verified: `exit 3`
  gives `3`). Docker's own failures use **125** (bad flag or daemon error), **126** (command cannot run), **127**
  (command not found, verified). **137** = stopped by `SIGKILL` (out of memory, verified with `-m 16m`, or `docker kill`,
  or `docker stop` after its grace period). **143** = the process ended after `SIGTERM`.
- `docker stop` sends `SIGTERM`, waits (10 seconds by default, `-t` changes it), then `SIGKILL`. A program that is
  process 1 in a container gets no default signal handling, so `sleep` or a shell as process 1 ignores `SIGTERM` and is
  stopped only after the wait (exit 137). The exec form `CMD ["python", "app.py"]` makes the program process 1;
  the shell form `CMD python app.py` runs it under `/bin/sh -c`. `--init` adds a tiny init process. (Verify the exact
  exit status of each example with the runner before you state it.)
- `-p 8080:80` is **host:container**. `EXPOSE` only documents a port; it publishes nothing. Inside a container,
  `localhost` is the container itself, not the host. An app that listens on `127.0.0.1` inside the container cannot be
  reached through a published port; it must listen on `0.0.0.0`.
- Containers on a **user-defined network** find each other by name (verified: `ping db` works there); on the default
  `bridge` network they do not (verified: busybox prints `bad address 'db'`). Compose makes a network for each project,
  and the **service name** is the host name.
- Named volumes survive `docker rm` (verified); `docker compose down` keeps them; `docker compose down -v` deletes them.
  A bind mount (`-v "$PWD/conf:/etc/app:ro"`) shows a host folder; `:ro` makes it read-only.
- Environment: `ENV` in the Dockerfile sets a default; `docker run -e` overrides it. Anything in `ENV` or `ARG` is
  readable later (`docker inspect`, `docker history`), so it is never the place for a secret.

Building:
- Every instruction is a build step with a cache entry. When a step's inputs change (the instruction text, or for
  `COPY`/`ADD` the files' content), that step and **every later step** run again (verified: changing `app.py` re-ran
  `COPY app.py .` and the later `RUN`, while `WORKDIR` stayed `CACHED`). Copy the dependency list and install
  dependencies before copying the code.
- Only `RUN`, `COPY` and `ADD` change the filesystem; `ENV`, `WORKDIR`, `USER`, `CMD`, `EXPOSE` change settings
  (BuildKit history shows `WORKDIR` with a small size; do not claim "zero").
- A file deleted in a later `RUN` still exists in the earlier layer and is shipped. Secrets: BuildKit secret mounts
  (`RUN --mount=type=secret,id=token ...` with `docker build --secret id=token,src=token.txt`) are available only
  during that `RUN` and are not stored in the image.
- `.dockerignore` keeps files out of the **build context**, so `COPY . .` cannot copy them (`.env`, `.git`, caches).
- Multi-stage builds: `COPY --from=build` copies only named files from an earlier stage; the final image has only the
  last stage's layers.
- `HEALTHCHECK` is a Docker feature: `docker ps` shows `(healthy)` / `(unhealthy)` (verified after two failed checks with
  `--health-retries 2`), and Compose `depends_on: condition: service_healthy` waits for it. **Kubernetes ignores
  `HEALTHCHECK`** and uses its own probes (the `cloudops` course).
- `ADD` can fetch URLs and unpack archives; prefer `COPY` for local files.

Compose:
- The default file name is `compose.yaml`. The top-level `version:` key is obsolete (Compose ignores it and warns): never
  write it. `docker compose` (with a space) is the current command; `docker-compose` is the old one.
- `depends_on` alone only orders start-up; it does not wait for the other service to be ready. Use
  `condition: service_healthy` with a health check.
- `docker compose config` prints the merged, normalised file (verified: it adds defaults such as `required: true`).
  `docker compose config --services` prints services in dependency order (verified: `db` before `api`); do not
  promise alphabetical order.

CI/CD (state as "in GitHub Actions" or "most CI systems" where it is product-specific):
- A workflow file in `.github/workflows/` has triggers (`on:`), jobs, and steps (`uses:` an action or `run:` a command).
  Jobs run **in parallel on separate fresh machines** unless `needs:` orders them; files do not carry over between jobs
  (use artefacts). Steps in a job run in order on one machine and stop at the first failure.
- A job whose `needs` failed is **skipped** (unless it uses a condition such as `if: always()`).
- A matrix runs one job per combination of the listed values (`include` adds, `exclude` removes combinations);
  `fail-fast` (on by default in GitHub Actions) cancels the other combinations when one fails.
- A **cache** speeds up later runs and may be missing at any time; an **artefact** is a result to keep or pass on.
  Cache keys use a hash of the lock file so changed dependencies get a new cache.
- Secrets are masked in logs, but masking is not protection (a changed or encoded value is not masked). Secrets are not
  given to workflows triggered by pull requests from forks. Give the CI token the least `permissions:`. Prefer short-lived
  cloud credentials (OpenID Connect) to stored keys. Pin third-party actions to a full commit SHA (a tag can be moved).
  `pull_request_target` runs with secrets; checking out the pull request's code in it is dangerous.
- Branch protection rules, rulesets, required reviews and required status checks are **hosting-service features**, not
  Git features (say so, as the Git course does).
- Continuous **delivery**: every change is releasable and a person decides to release; continuous **deployment**: every
  change that passes goes to production automatically.
- **Build once, deploy many**: the same image digest moves from staging to production; rebuilding for production means
  production runs something never tested.
- Rolling update: two versions run at the same time, so changes must be compatible both ways (database changes in
  "expand, then contract" steps). Blue-green: two full environments, switch traffic at once, switch back fast, costs
  double while both run. Canary: a small share of traffic first, compare with the baseline, then increase or roll back.
- Feature flags separate **deploy** (code is in production) from **release** (users get the feature). Percentage rollouts
  must be **stable** per user (hash the user id; never random per request). Old flags are debt: remove them.
- GitOps: the desired state is in Git; an agent in the target environment pulls and reconciles; a rollback is a Git
  revert. Argo CD and Flux are common tools (names only).
- DORA's four key metrics: deployment frequency, lead time for changes, change failure rate, time to restore service.
  (DORA has added more measures over the years; teach these four as "the four key metrics".)

Misconceptions to target with wrong options (each with a `why`): "a container is a small virtual machine";
"`latest` means newest"; "`EXPOSE` opens the port"; "`localhost` in a container is my laptop"; "deleting a file in a later
`RUN` removes it from the image"; "`depends_on` waits until the database is ready"; "a stopped container's data is gone"
(it is gone after `rm`); "secrets in CI logs are safe because they are masked"; "rebuild the image for production";
"a canary with 3 requests and 0 errors is safe"; "a feature flag can pick users with `random()`"; "jobs in a workflow
share files"; "a cache is the same as an artefact"; "rolling back the app also rolls back the database".

## 6. Shared conventions (both writers use exactly these)

**The company: Fernway.** Fernway is a small invented company that runs a city **bike-share app**: people find a bike on a
map, unlock it, ride, and get a receipt. It is a friendly, realistic workplace for adults and safe for children.
The same company appears in `cloudops`.
- Services (always these names): `web` (the website, nginx), `api` (the Python service the app talks to), `worker`
  (sends ride receipts), `db` (the database), `cache`. Images: `fernway/web`, `fernway/api`, `fernway/worker`, with
  semantic version tags (`fernway/api:1.4.0`, then `1.4.1`, `1.5.0`). Main branch `main`.
- The `api` in real-tool items is tiny and needs no network: a folder with `health.txt` (`ok`) and `version.txt`
  (`1.4.0`), served by `python -m http.server 8000`, so `wget -qO- http://api:8000/health.txt` prints `ok`. Use this
  shape whenever a service must answer.
- The team (invented names from many cultures): Amara (platform lead), Kenji (backend developer), Sofia (on call this
  week), Tariq (release manager), Lin (security), Mateo, Priya, Oskari, Zainab, Ngozi, Joon, Leila. Pool items may use
  other invented names and other small invented companies (a library app, a weather station network, a school
  timetable app, a plant shop) for "new story" variety.
- Environments: `dev`, `staging`, `prod`. Regions or hosts are invented (`node-a`, `node-b`).
- Fake secrets look obviously fake: `example-token-123`. Never a realistic key format (no `AKIA...`, no `ghp_...`).

**Python model shapes** (use exactly these so lessons fit together):
- An image: `{"name": "fernway/api", "tag": "1.4.0", "layers": ["base", "deps", "code"]}`; a reference string
  `"fernway/api:1.4.0"`; a digest is a short string `"sha256:a1b2"` in models (never a real hash).
- A container: `{"name": "api", "image": "fernway/api:1.4.0", "state": "running", "ports": ["8000:8000"]}`; states are
  Docker's words `"created"`, `"running"`, `"exited"`.
- A Dockerfile in a model: a list of strings, one instruction per item: `["FROM python:3.12-alpine", "COPY . ."]`.
- A pipeline: `jobs = {"lint": [], "test": ["lint"], "build": ["test"]}` (job name to its `needs` list); results use
  GitHub's words `"success"`, `"failure"`, `"skipped"`. A step list: `[("install", True), ("test", False)]` (name,
  passes). When several jobs are ready at once, process them in alphabetical order so the output is fixed.
- A matrix: `{"python": ["3.12", "3.13"], "os": ["linux", "windows"]}`; expand with `itertools.product` over
  `sorted(matrix)` keys and print each combination as `"linux / 3.12"`-style strings.
- Traffic and releases: `{"requests": 1200, "errors": 3}` per version; percentages as whole numbers (`5`, `25`).
- Flag bucketing: `int(hashlib.sha256(f"{flag}:{user}".encode()).hexdigest(), 16) % 100` (always this exact recipe).
- Print with `print`, f-strings, `json.dumps(..., sort_keys=True)` for dictionaries with several keys.

**Glossary** (introduce in bold once, where the syllabus says, then use consistently): image, container, layer, tag,
digest, registry, build context, base image, multi-stage build, volume, bind mount, network, health check, compose
file, service, pipeline, workflow, job, step, runner, artefact (British spelling in text; the GitHub action is named
`upload-artifact`), cache, matrix, secret, branch protection, environment, continuous delivery, continuous deployment,
rolling update, blue-green, canary, rollback, feature flag, GitOps, SBOM, vulnerability (CVE), supply chain.

## 7. Style

All rules of the content guide apply (no contractions, no em dashes, `inline code`, invented names, no brands as
examples, limits). Additionally:
- Technology names are fine when teaching the tool: Docker, Podman, containerd, Compose, GitHub Actions, GitLab CI,
  Jenkins, Argo CD, Flux, Trivy, Grype, Syft, cosign, Docker Hub. Real-tool cards that cannot be verified (a GitHub
  Actions run, a scanner report) are `norun: true` teach cards titled "Real tools: ..." and contain no output.
- Adult workplace themes, child-safe words: "the app is down", "on call", "a release", "a bug report". Say "stops the
  process at once" for `SIGKILL`; the words `kill` and `OOMKilled` appear only inside real names (`docker kill`,
  `SIGKILL`). Call a kill switch an "off switch". Say "incident review" (a "postmortem" in many teams).
- Introduce each command in **bold** or as `code` once, with what it does. Prefer long options in teaching (`--name`,
  `--detach` shown once next to `-d`), short ones afterwards.
- Security is taught as care (least privilege, protect secrets, verify what you run), never as attack.
- No claims about jobs, pay, certifications' content or which tool "wins". Do not state product version numbers except
  the pinned ones in this brief; say "check the current version" for actions such as `actions/checkout@v4`.
- No idea before the syllabus teaches it: Compose from `ct-compose` on; CI YAML from `ct-ci-basics` on; multi-stage from
  `ct-multi-stage` on. Linux and Git basics may be used from the start.

## 8. Lesson shape

Each lesson: 9 to 12 steps, starting with a `teach` card; 2 to 4 teach cards (most real-tool lessons have at least one
real transcript); at least 5 practice items with at least one `predict`, one `fill`, one `order` or `spot`, and a
Python `write` as the last step; exactly 2 hints on every `fill`, `order` and `write` in `steps`; `explain` on every
practice item; every wrong mcq option has a `why`. A `worked` example (section 1). A pool of **10** check items (`mcq`,
`predict`, `fill`, `spot`; new stories and values; the 5 most representative first; at least 4 are `fill`s or typed
`predict`s; mix real-tool and Python items in about the lesson's proportion). Use a `trace` step for a Python model
where values change step by step (the cache walk, the pipeline runner, the rolling update).

A typical real-tool lesson: teach (transcript) → mcq → teach (transcript) → predict (tool) → fill (tool) → teach (Python
model) → predict (Python) → spot (tool or file) → order (tool) → write (Python).

## 9. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons (and the Linux, Git and Python courses) taught.
"Real" = verified items with the real tool (`docker` unless noted); "Model" = the Python idea and its `write` task.

### Unit 1, Containers from the outside: `u1-containers.js` (`ct-u1`)
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-why-containers` | Why containers? | what containers are for | `docker run --rm alpine:3.20 echo ...`; `uname -s` prints `Linux` (also on Mac/Windows, VM explained); predict the output of a `docker run` | apps need different versions of the same tool on one server; write `conflicts(apps)` returning the clashing tool names, sorted | "works on my machine"; image vs container; shared kernel vs VM (mcq with VM misconception); OCI names Docker, Podman, containerd; prerequisites stated once |
| `ct-run` | Running and stopping containers | the container life cycle | `--rm`, `-d`, `--name`; `docker ps -a --format '{{.Names}} {{.State}}'`; `docker stop -t 1`, `start`, `rm`; exit status passes through (`sh -c 'exit 3'; echo $?` prints `3`) | life cycle as a transition table; write `apply(state, command)` for `start`, `stop`, `rm` with "not allowed" for a wrong move | `-it` in text only; `stop` keeps the container, `rm` deletes it; order item: run, stop, rm, `ps -a` |
| `ct-images-layers` | Images, layers and tags | read-only layers and a writable layer | `docker image ls --format '{{.Repository}}:{{.Tag}}'`; `docker tag` gives a second name (ids equal); `docker diff` after a change (verify `A`/`C` lines); a file written in a `--rm` container is gone next run | layers as dictionaries, later wins, `None` means deleted; write `merged(layers)` | tag is a name, `latest` is not "newest" (mcq); layers are shared between images; never show sizes |
| `ct-inspect-debug` | Looking inside: logs, exec and inspect | reading a container's state | `docker logs` (`--tail 2`), `docker exec api cat version.txt`, `docker inspect --format '{{.State.ExitCode}}'`, `{{.State.OOMKilled}}`; `docker run -m 16m` memory example ends with `137` | write `explain_exit(code)` mapping 0, 1, 125, 126, 127, 137, 143 to short messages | logs are what process 1 writes to stdout/stderr (apps should log there, not to files); spot: `docker exec` on a stopped container |

### Unit 2, Building images: `u2-building-images.js` (`ct-u2`)
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-dockerfile` | Your first Dockerfile | building an image from a recipe | `$ cat Dockerfile` (FROM, WORKDIR, COPY, CMD exec form), `docker build -q -t fernway/api:1.4.0 . > /dev/null`, run it; file fill on the Dockerfile (`target`) | parse instruction lines; write `count_layers(lines)` counting `RUN`, `COPY`, `ADD` | the **build context** `.`; `EXPOSE` documents only (mcq); exec vs shell form of `CMD`; `ENV` default |
| `ct-build-cache` | The build cache and step order | cache invalidation | build twice and show cache lines with the excerpt form `docker build --progress=plain . 2>&1 \| grep -E '^#[0-9]+ (\[\|CACHED)' \| sed -E 's/^#[0-9]+ //'` (observed: `[2/4] WORKDIR /app` then `CACHED`); spot: code copied before dependency list | write `rebuilt(steps, changed)` returning the steps that run again (first changed step and all after) | **depends on the verifier**: confirm the build excerpt is stable or replace it by a verifier-provided "cache report"; `FROM` line includes a digest in real output: cut it (`cut -c1-40`) or avoid showing it |
| `ct-multi-stage` | Multi-stage builds and small images | keeping only what runs | two-stage Dockerfile: stage `build` makes `/out/report.txt` with `RUN`, final stage `FROM alpine:3.20` copies only it; `docker run --rm img ls /app` shows one file; order the Dockerfile lines (`target`) | write `final_files(stages, copies)` listing what ends up in the final image | smaller = faster pulls and fewer packages to patch; alpine (musl), slim, distroless (no shell: harder to debug), `scratch`; sizes only in words |
| `ct-dockerfile-hygiene` | Safer Dockerfiles | non-root, ignore files, health checks | `USER` then `docker run --rm img id -u` prints `10001`; `.dockerignore` keeps `.env` out (`ls -a` inside the image); `HEALTHCHECK` with short interval, `sleep 3`, `docker inspect --format '{{.State.Health.Status}}'` | write `lint(lines)` returning warnings in fixed order: no `USER`, `:latest` or no tag in `FROM`, `ADD` of a local file | pin base tags; `COPY` over `ADD`; health is Docker-only (Kubernetes ignores it: one sentence, details in `cloudops`) |

### Unit 3, Configuration, data and networks: `u3-config-data-networks.js` (`ct-u3`)
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-config-env` | Settings from the environment | one image, many environments | `-e LOG_LEVEL=debug`, `--env-file app.env`, `printenv LOG_LEVEL` inside; `ENV` default overridden by `-e`; `docker inspect --format '{{.Config.Env}}'` shows values in plain text | write `effective(image_env, env_file, cli)`: later sources win (verify Docker's real precedence of `--env-file` vs `-e` with the runner before writing it) | same image to dev, staging, prod; never secrets in `ENV`/`ARG`; the twelve-factor idea in one sentence |
| `ct-volumes` | Keeping data: volumes and bind mounts | data that outlives a container | named volume survives `--rm` (verified: `saved` read back); `docker volume ls --format '{{.Name}}'`; bind mount with `:ro`, writing fails (show exit status, describe the message) | write `survives(storage, action)` for container layer, volume, bind mount vs `stop`, `rm`, `down -v` | non-root user and volume ownership (mcq); back up volumes |
| `ct-networks-ports` | Networks and ports | how containers talk | user-defined network: `wget -qO- http://api:8000/health.txt` prints `ok`; on the default bridge the name is unknown (show exit status); `-p 8080:8000` host:container | write `port_conflicts(containers)` finding host ports used twice | `localhost` inside a container (mcq); listen on `0.0.0.0`; publish only what must be public; `127.0.0.1:8080:8000` |
| `ct-compose` | Docker Compose: many services, one file | multi-service apps | `$ cat compose.yaml` (`name: fernway`, `web`, `api`, `db`, healthcheck, `depends_on` with `condition: service_healthy`); `docker compose --progress quiet up -d`; `docker compose ps --format '{{.Service}} {{.State}}'`; `exec`, `logs`, `config --services`, `down` | write `start_order(depends)`: start a service after its dependencies, alphabetical among ready ones | service name = host name; `version:` obsolete; `down` vs `down -v` (mcq); file fill on `compose.yaml` |

### Unit 4, Shipping images safely: `u4-shipping-images.js` (`ct-u4`)
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-registries-tags` | Registries, tags and digests | naming and moving images | local `registry:2` in setup; `docker tag` + `docker push localhost:5000/fernway/api:1.4.0` (show only `--quiet` or no output: verify); `docker inspect --format '{{index .RepoDigests 0}}'` (digest normalised, equality kept); re-tag moves the tag | write `resolve(ref, tags)` where tags map to digests; show a moved tag changes what `:1.4` means while the digest does not | name parts `registry/namespace/repo:tag`; default registry and tag; tag by version and by Git commit; immutable tags; **depends on the verifier allowing a local registry** |
| `ct-image-security` | Image security: scans and SBOMs | finding known vulnerabilities | list packages in a pinned image: `docker run --rm alpine:3.20 apk info \| sort \| head -n 3` (stable only because the image is pinned by digest: verify) | SBOM as a list of `(package, version)`; advisories as a dict; write `findings(sbom, advisories, min_severity)` failing on HIGH and CRITICAL | **CVE**, severity, **SBOM** (SPDX, CycloneDX names), scanners (Trivy, Grype, Docker Scout: `norun` "Real tools" card, no output); fix by rebuilding on a patched base; fewer packages, fewer findings |
| `ct-build-secrets` | Keeping secrets out of images | secrets at build and run time | bad: `ARG TOKEN` then `docker history --no-trunc --format '{{.CreatedBy}}' img \| grep -c example-token` prints a count above 0 (verify); good: `RUN --mount=type=secret,id=token` with `docker build --secret`, the same check prints `0`; deleted-in-later-layer example | write `leaks(history_lines)` returning lines that look like secrets (`token=`, `password=`), case-insensitive | a leaked secret must be **rotated**; runtime secrets come from the platform (files or env set at run time); `.dockerignore` for `.env` |
| `ct-troubleshoot-containers` | Troubleshooting containers | a method for broken containers | four short cases: exits at once (CMD finished), `127`, app bound to `127.0.0.1` so `wget` through the network fails (show exit status), non-root cannot write to a root-owned folder (exit status, describe message) | write `next_check(symptom)` (a decision table: state, logs, exit code, inspect) | method: `ps -a` state, `logs`, `inspect` exit code and `OOMKilled`, `exec`; change one thing at a time |

### Unit 5, Continuous integration: `u5-continuous-integration.js` (`ct-u5`)
Workflow files are shown with `tool: 'ci'` (`$ cat .github/workflows/ci.yml`, at most 12 lines per block, split long
files across cards) and queried with `yq` only where it helps (introduce `yq` once in `ct-ci-basics`: "reads YAML like
`grep` reads text"; for example `yq '.jobs \| keys' ci.yml`). Pipeline behaviour is always a Python model.
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-ci-basics` | What continuous integration does | automatic checks on every change | `cat` a 10-line workflow (`on: [push, pull_request]`, one job, `runs-on`, `actions/checkout`, `run: python -m unittest`); `yq '.jobs \| keys'`; mcq on what triggers it | write `run_steps(steps)`: run in order, stop at first failure, later steps `skipped`, print each status | a **runner** is a fresh machine; fast feedback; a red `main` is fixed first; GitLab CI and Jenkins named |
| `ct-ci-jobs` | Jobs, needs and artefacts | job graphs | workflow with `lint`, `test`, `build` and `needs`; `yq '.jobs.build.needs'`; spot a `needs` naming a job that does not exist (verifier checks it with `yq`) | write `waves(jobs)` (jobs that can run together, alphabetical) and mark dependents of a failed job `skipped` | jobs do not share files: artefacts; build once and test what you built |
| `ct-ci-cache-matrix` | Caching and matrix builds | faster and wider pipelines | `cat` a job with `strategy.matrix` and `actions/cache` keyed with `hashFiles('requirements.txt')`; `yq` counts matrix values | write `expand(matrix, exclude)` with `itertools.product`; a cache key from `hashlib.sha256` of the lock file text (first 8 hex characters) | cache vs artefact (mcq); a changed lock file gives a new key; `fail-fast`; Docker layer cache in CI named |
| `ct-ci-secrets-protection` | Secrets, permissions and protected branches | safe pipelines | `cat` a workflow with `permissions: contents: read` and `${{ secrets.DEPLOY_TOKEN }}` (fake name); spot the line that prints a secret | write `review(workflow)` on a dict: flags `write-all` permissions, unpinned third-party actions (not a 40-hex SHA), `pull_request_target` | masking is not protection; forks get no secrets; OIDC instead of stored keys; branch protection is a hosting feature |

### Unit 6, Continuous delivery and releases: `u6-delivery-and-releases.js` (`ct-u6`)
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-cd-pipelines` | From build to production | promoting one artefact | tag one image for `staging` and `prod`; `docker image inspect --format '{{.Id}}'` shows the same id for both (depends on equality-preserving normalisation) | write `can_promote(tested, candidate)` comparing digests and required checks | continuous delivery vs deployment (mcq); environments and approvals; build once, deploy many |
| `ct-rolling-bluegreen` | Rolling and blue-green deployments | replacing a running version | compose with services `blue` and `green` serving different `version.txt`; `wget` each prints `1.4.0` / `1.5.0` | trace and write a rolling update: replace `n` at a time, print old/new counts per step | two versions live at once (compatibility, expand and contract); blue-green switch back; cost of doubling |
| `ct-canary` | Canary releases and rollback | judging a new version with real traffic | none (Python lesson; one `norun` "Real tools" card naming Argo Rollouts and Flagger, no output) | write `decide(baseline, canary, min_requests)` returning `"wait"`, `"promote"` or `"rollback"` on error rate | minimum sample size (mcq: 3 requests are not evidence); steps 5, 25, 50, 100; roll back fast, then investigate; roll forward named |
| `ct-feature-flags` | Feature flags: deploy is not release | turning features on safely | none (Python lesson) | write `enabled(flag, user, percent)` with the fixed sha256 recipe; predict which users are in a 20% rollout | stable bucketing, never `random()` (mcq); off switch; remove old flags; dark launch |

### Unit 7, Delivery as a team practice: `u7-delivery-practice.js` (`ct-u7`)
| id | title | concept | real-tool items | Python model and write | key points and items |
|---|---|---|---|---|---|
| `ct-gitops` | GitOps: Git as the source of truth | pull-based delivery | `cat` a small deploy file in a "config" folder pinning an image digest (YAML, `tool: 'ci'` for parsing); mcq on push vs pull delivery | write `reconcile(desired, actual)` returning sorted actions `create`, `update`, `delete` | changes by pull request (review, audit trail); drift is corrected; rollback = revert; Argo CD, Flux named; `cloudops` builds the controller loop in more detail |
| `ct-supply-chain` | Trusting what you ship | software supply chain | `cat` a Dockerfile `FROM` line pinned by digest (display file; keep lines within 64 characters by splitting the explanation, verify) | write `check_refs(refs, allowed)` accepting only digests from allowed registries | lock files, pinned actions, signed images (cosign), provenance (SLSA named, modest), SBOM attached to the image |
| `ct-safe-changes` | Changes that are safe to roll back | backward-compatible releases | none or one compose transcript | write `valid_plan(steps)` checking the expand, migrate, contract order of a database change | expand and contract; never drop a column the old version reads; config changes are releases too; rollback vs roll forward |
| `ct-pipeline-health` | Fast and reliable pipelines | measuring delivery | none (Python lesson) | write `dora(deploys)` computing deployment count, change failure rate and median lead time (whole hours) from a list of dicts | flaky tests (rerun shows pass and fail on the same commit), keep `main` green, the four key metrics, measure teams not people |

### Unit 8, Capstone: ship the Fernway api: `u8-capstone.js` (`ct-u8`)
Three build lessons for one project; they introduce nothing new. Each slice runs alone.
| id | title | concept | scope |
|---|---|---|---|
| `ct-capstone-1` | Capstone 1: containerise the api | Dockerfile and Compose | good cache order, non-root, health check, `.dockerignore`, compose with `web`, `api`, `db` and a volume; real transcripts; Python: `lint` and `rebuilt` from units 2 |
| `ct-capstone-2` | Capstone 2: a pipeline for it | CI | workflow with `lint`, `test` (matrix), `build` (needs, cache, artefact), least permissions; Python: a runner that expands the matrix, orders jobs and skips dependents of a failure |
| `ct-capstone-3` | Capstone 3: release with a canary | delivery | promote one digest, canary decision, flag rollout, rollback; end with an encouraging teach card on what to learn next (the `cloudops` course: Kubernetes, Terraform, observability); no claims about jobs or pay |

## 10. Two writers: who writes what, and what must stay consistent

- **Writer A: units 1 to 4** (`ct-u1` to `ct-u4`, 16 lessons, mostly Docker transcripts). Writer A sets the transcript
  conventions: the exact `--format` templates, the Fernway `api` folder shape, the image list in use, the "Real tools"
  card style. Writer A writes a short note at the top of `u1-containers.js` (a JavaScript comment) listing the
  templates used, so writer B copies them.
- **Writer B: units 5 to 8** (`ct-u5` to `ct-u8`, 15 lessons, mostly CI YAML and Python models). Writer B may use
  everything units 1 to 4 teach; the capstone reuses writer A's Dockerfile and compose file shapes exactly.
- Both keep identical: Fernway names, service and image names, version numbers (`1.4.0` is "the current version" until
  unit 6 introduces `1.5.0`), the Python model shapes and words in section 6, the glossary, the `tool` marking, the
  normalisation rules, British spelling ("artefact", "behaviour") in text.
- Shared vocabulary decided here, not by the writers: "image", not "container image" after the first lesson;
  "workflow" for a GitHub Actions file, "pipeline" for the general idea; "roll back" (verb) and "rollback" (noun).
- Neither writer edits the other's files or `content/index.js`. Questions about the verifier go to
  `docs/VERIFY_TOOLS.md`, not to workarounds.

## 11. What depends on the verification format (`docs/VERIFY_TOOLS.md`)

Follow that file where it differs. Items here that must be confirmed there:
1. The item marker (`tool: 'docker' | 'ci'`), the hidden-file field (`files`), `setup`, `check`, and the runner script.
2. Support for tool `predict` items and for file fills and spots (`target`). Fallbacks are in section 3.
3. The exact pinned image list and whether a local `registry:2` and published ports may be used.
4. Normalisation: ids and digests with equality kept, relative times, column widths compared with spaces squashed.
5. A stable form of build-cache output for `ct-build-cache` (excerpt filter or a verifier report).
6. Whether waiting (`sleep`, or a hidden wait-until field) is supported for health checks.
7. How CI YAML is checked (`yq` queries, a structural check that every `needs` names a real job).

## 12. Before you report

1. `node tools/verify-content.mjs --unit ct-uN` ends with **0 errors and 0 warnings** for each of your units (use
   `--lesson <id>` while working).
2. Every output comes from real runs with the verifier's runner, never from memory or from this brief.
3. Every statement is true (section 5). Where two answers are defensible, the question says which the course uses.
4. Re-read every lesson as a learner who knows Linux and Git but not Docker: unambiguous answers, true explanations,
   hints that stop short of the answer, wrong options whose `why` addresses a real misconception, pool items with new
   stories, hidden setup always explained in the prompt or the transcript.
5. Do not edit files outside your units. Do not change ids, `content/containers/index.js` or the unit `id`, `title`,
   `blurb`. Clean up nothing by hand on the host: each item's daemon is thrown away by the verifier.

## 13. Course metadata proposal (`content/index.js`)

```js
{
  id: 'containers',
  title: 'Containers and CI/CD',
  lang: 'python',
  glyph: 'Ctr',
  accent: 'containers',
  tagline: 'Package apps in containers and ship them safely with pipelines.',
  load: () => import('./containers/index.js'),
}
```
Accent: a new token `--lang-containers: #22c2b8` (teal, a free hue between `sql` and `go`); light
`--accent-text: #0f766e`, night `--accent-text: #7fe9df`, `--accent-ink: #0b0e1a`, added next to the other
`[data-accent]` rules in `css/app.css`. Course `about` (for `content/containers/index.js`): "Containers package an app with
everything it needs, so it runs the same everywhere. You learn to build good images, run several services together, and
ship changes safely with automatic pipelines and careful releases. Every Docker command and output here was checked
with the real tools. You should know the Linux command line, Git basics and basic Python first."
