# Git course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool). This brief adds what
is specific to the course `git` (`content/git/`, lesson ids start with `git-`). Reference for structure, tone and level
of detail: `content/javascript/u1-first-steps.js` and the Full-Stack course (`docs/FULLSTACK_BRIEF.md`,
`content/fullstack/`), which uses the same idea of teaching a tool through small runnable models.

The course teaches Git in two complementary ways, because the practice window cannot run a real Git:

1. **The mental model, as runnable JavaScript.** Git is a graph of commits plus pointers (branches, `HEAD`). A learner
   who can predict what happens to that graph understands Git. Model items (`predict`, `write`, `trace`) run as plain
   JavaScript in the practice window and are checked by the verifier with real Node.
2. **The real commands, checked against the real `git`.** Teach cards show real terminal sessions; `fill`, `order`,
   `spot` and `mcq` items practise real commands. These are marked `shell: true` and are replayed by the verifier in a
   scratch repository with the real `git` (see section 3). So every command and every line of output a learner sees is
   true for real Git.

The course language is JavaScript (`lang: 'javascript'`). Learners should know basic JavaScript (variables, objects,
arrays, functions, `for`, `if`); the model snippets stay simple.

## 1. The JavaScript repository model (use exactly this shape in every lesson)

```js
const repo = {
  commits: { c1: { parents: [], msg: "First" }, c2: { parents: ["c1"], msg: "Add notes" } },
  branches: { main: "c2" },
  head: "main",            // the name of the current branch (or a commit id when detached)
};
```
- Commit ids are short labels `c1`, `c2`, ... (never real hashes). `parents` is always an array: `[]` for the first
  commit, one id normally, two for a merge commit.
- A commit may carry `files: { "a.txt": "hello" }` when a lesson is about content (snapshots, diff, restore, conflicts).
- The staging area is `{ staged: { "a.txt": "hello" } }` style data only in the lessons about staging.
- Snippets are at most 12 lines (lines 40 characters or fewer where possible), complete, deterministic and runnable
  alone; helpers are tiny and repeated in each snippet that needs them. Design each item around ONE idea.
- Print with `console.log(JSON.stringify(x))` or join strings. No clock, no randomness, no real hashes.
- Every lesson needs at least one JavaScript `predict` and one JavaScript `write` about the model (the verifier
  requires `predict`, `fill` and `write` kinds in a lesson). For `write` prefer `expectOutput` plus `mustUse` /
  `mustNotUse` regexes that stop hard-coding but accept every reasonable solution; stress-test your checks with two
  valid alternative solutions and one cheat.

## 2. Real commands: transcripts and command items

Mark every such step or pool item with all three of: `shell: true`, `norun: true`, `lang: 'shell'`.

- **Transcript** (`teach`, `mcq` with `code`, and the `worked` example): `code` is an array of lines. A line that starts
  with `$ ` is a command. Every other line is the output the command prints (standard output and standard error
  together) up to the next command. The verifier replays the commands and compares the output exactly, ignoring only:
  commit hashes (7 to 40 hex characters), the repository path in `Initialized empty Git repository in ...`, trailing
  spaces. Write hashes as realistic short hashes such as `a1b2c3d` (they are normalised). Show the output of EVERY
  command: a command that prints nothing has no lines after it.
- **`fill`**: `code` lines are commands (an optional leading `$ ` is allowed); blanks `___`; with the first chip of every
  blank all commands must run without error. Distractor chips must be wrong in a way a learner could believe.
- **`order`**: `lines` are commands in a valid order; `strict: true` unless every other order is also valid (`alt`).
  The verifier runs the right order (and `alt` orders) and requires success.
- **`spot`**: `code` lines are commands with one wrong line (`bugLine`, `fix`). The fixed version must run without
  error. Add `error: "git"` when the buggy version must fail (a command exits non-zero); leave it out when the bug is a
  command that runs but does the wrong thing.
- `gitSetup: [commands]`: hidden commands run first (for example to make a bare "remote" with
  `git init --bare ../remote.git`, or to create commits so the learner starts mid-story). Setup must succeed.
- `allowFail: true` on a fill / order / spot lets commands exit non-zero (rare).
- Authors MUST try everything in the real Git before writing it down: `node tools/gitrun.mjs "git init" "echo hi > a.txt"
  "git status -s"` prints a real transcript (commands before a lone `--` argument are silent setup). Copy real output.
- The scratch repository is fresh for every item: the branch is `main`, the author is fixed, there is no editor, no colour,
  no global or system configuration. Files are created with `echo text > file`. Use `printf` for several lines.

Rules so transcripts stay true for every learner's Git version:
- Prefer **stable, short output**: `git status -s` (or `-sb`), `git log --oneline` (add `--decorate` or `--graph` only
  when the lesson is about them), `git commit -q` when the commit summary is not the point, `git branch`, `git diff`.
  Do not show the long advice paragraphs of plain `git status`, detached-HEAD warnings, or anything with dates, times,
  author names or absolute paths (other than `Initialized empty Git repository in ...`). Say in text what those say.
- Use the modern commands `git switch` and `git restore`, and `git init`. Mention `git checkout` in one short sentence the
  first time a lesson meets the same job ("older guides use `git checkout`"). Default branch name: `main` (older
  repositories may use `master`; say so once in `git-first-repo`).
- Never use an interactive command (`git rebase -i`, `git add -p`, an editor). Never rely on a pager.
- No `git push --force` as advice. `--force-with-lease` may be explained as the careful version, with a warning.
- Do not show credentials, tokens, real remote hosts or real people. Remotes in practice are local bare repositories made
  in `gitSetup` (`../origin.git`). In text you may name hosting services (GitHub, GitLab) as technology names.
- Pull requests, forks and issues are features of hosting services, not of Git: say so wherever they appear.
- Real-world statements must be true: staging area, `HEAD`, detached HEAD, fast-forward vs merge commit, what
  `reset --soft/--mixed/--hard` change, what `revert` does, rebase rewrites history (do not rebase shared commits), stash
  does not include untracked files by default, `.gitignore` does not affect files already tracked, `fetch` vs `pull`,
  upstream branches, tags, `blame`, `bisect`, and why secrets committed once must be treated as leaked.

## 3. How the verifier checks it

`node tools/verify-content.mjs --unit git-u1` runs the JavaScript items with Node and replays every `shell: true` item with
the real `git` (tools/gitrun.mjs). It must end with **0 errors and 0 warnings**. Shell items that are wrong (output
differs from real Git, a command fails, an order that fails) are reported as errors with the real output.

## 4. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons of this course taught. "Build" lessons introduce
nothing new. Every lesson has 9 to 12 steps, 2 to 4 teach cards (at least one with a real transcript where commands are
involved), a `worked` example of a different problem, a pool of 10 items (the 5 most representative first; at least 4 are
`fill`s or typed `predict`s), and the shared structure in the guide.

### Unit 1, Saving your work: `u1-why-version-control.js` (`git-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `git-why` | Why we save versions | what version control is for | the "final_v2_really_final" problem; history, undo, teamwork; a commit is a saved snapshot with a message; model: a list of snapshots |
| `git-first-repo` | Your first repository | making a repository | `git init`, the working folder, the hidden `.git` folder, `git status -s`; untracked files; `main` vs older `master` |
| `git-first-commit` | Stage and commit | the three areas | working folder, staging area, repository; `git add`, `git commit -m`; why staging exists; model: three places a file can be |
| `git-log` | Reading the history | commits form a chain | `git log --oneline`; every commit points to its parent; newest first; `git show` for one commit (short output); model: walk the parent chain |

### Unit 2, Working with changes: `u2-working-with-changes.js` (`git-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `git-diff` | Seeing what changed | status and diff | `git status -s` letters, `git diff` (+ and - lines), `git diff --staged`; model: compare two lists of lines |
| `git-undo-changes` | Undoing before you commit | restoring | `git restore file`, `git restore --staged file`; what is lost (uncommitted work); model: restore a file from the last commit |
| `git-amend` | Fixing the last commit | amend | `git commit --amend --no-edit` and `-m`; add a forgotten file; only while the commit is not shared; model: replace the newest commit |
| `git-ignore` | Files Git should ignore | `.gitignore` | patterns `*.log`, `folder/`, `!keep.txt`; ignores only untracked files; `git rm --cached` for a file already tracked; model: a simple pattern matcher |

### Unit 3, Branches: `u3-branches.js` (`git-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `git-branch-idea` | A branch is a sticky note | what a branch is | a branch is a name that points to a commit; `HEAD` points to the current branch; committing moves the branch; model with the repo shape |
| `git-branch-commands` | Create and switch | branch commands | `git branch`, `git switch -c`, `git switch`, `git branch -d`; commits go on the current branch; `git log --oneline --all` |
| `git-merge-ff` | Merging: fast-forward | the simple merge | `git merge` when the branch is ahead; only the pointer moves; model: fast-forward |
| `git-merge-commit` | Merging: two lines of work | the merge commit | diverged branches; a merge commit has two parents; `git log --oneline --graph`; model: create a merge commit |

### Unit 4, Conflicts and history: `u4-conflicts-and-history.js` (`git-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `git-conflicts` | When two changes collide | merge conflicts | what causes one (same lines changed differently); the markers `<<<<<<<`, `=======`, `>>>>>>>`; edit, `git add`, `git commit`; `git merge --abort`; model: detect a conflict |
| `git-rebase` | Rebase: moving your work | rebase | replays commits on a new base; a straight history; it creates new commits; never rebase commits others have; model: re-parent commits |
| `git-stash` | Putting work aside | stash | `git stash`, `git stash list`, `git stash pop`; untracked files are not included by default; model: a stack |
| `git-reset-revert` | Going back safely | revert and reset | `git revert` makes a new commit (safe on shared work); `git reset --soft/--mixed/--hard` in plain words and the danger of `--hard`; model: move a branch pointer |

### Unit 5, Remotes and teamwork: `u5-remotes-and-teamwork.js` (`git-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `git-remotes` | Remotes and clones | a copy somewhere else | `git clone`, `git remote -v`, `origin`; the remote is another repository; practise with a local bare repository from `gitSetup`; model: two repos |
| `git-push-pull` | Push, fetch and pull | syncing | `git push -u origin main`, `git fetch`, `git pull`; remote-tracking branch `origin/main`; ahead and behind; `fetch` changes nothing in your files; model: two repos and copying commits |
| `git-rejected-push` | When a push is rejected | diverged history | why a push is rejected (the remote has commits you lack); fetch then merge or rebase, then push; why not to force; `--force-with-lease` as the careful tool; model: fast-forward check |
| `git-team-flow` | A branch for every task | feature-branch workflow | keep `main` working; short-lived branches; review before merge; pull requests are a hosting-service feature, not Git; delete merged branches; model: a tiny workflow check |

### Unit 6, Good habits: `u6-good-habits.js` (`git-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `git-good-commits` | Writing good commits | small commits, clear messages | one idea per commit; imperative short summary; why (not only what); commit often but not half-broken work; model: check a message against rules |
| `git-tags` | Tags for releases | naming a point in history | `git tag`, annotated `git tag -a -m`, `git tag` list, version numbers (major.minor.patch in plain words); tags do not move; model: tags as fixed pointers |
| `git-find` | Finding things | search the history | `git log --oneline -S"text"` or `--grep`, `git show`, `git blame` (short, with `-L`), the idea of `git bisect` (binary search); model: bisect on a list |
| `git-secrets` | Keeping secrets out | safe repositories | never commit passwords or keys; `.gitignore` for config files; a leaked secret must be replaced (rotate), deleting the commit is not enough; history is shared; model: scan lines for key-like text |

### Unit 7, Capstone: a team project: `u7-capstone.js` (`git-u7`)
Three build lessons for one small project ("camp recipes"). They introduce nothing new.
| id | title | concept | scope |
|---|---|---|---|
| `git-capstone-1` | Capstone 1: start the project | repository, commits, ignore | init, first commits with good messages, `.gitignore`, reading the log; model: the history so far |
| `git-capstone-2` | Capstone 2: a feature and a conflict | branches and merging | feature branch, diverge, merge, resolve a conflict; model: merge and conflict detection |
| `git-capstone-3` | Capstone 3: share and release | remotes, tags | local bare remote, push, tag a release, checklist; model: release checklist. End with an encouraging teach card on what to learn next (hosting services, reviews, the Full-Stack course here); no claims about jobs or pay |

## 5. Quality checklist before you report

1. `node tools/verify-content.mjs --unit git-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Everything you show about real Git comes from real runs (`node tools/gitrun.mjs ...`), not from memory.
3. Every statement is true for real Git (read section 2 "Real-world statements"). Where two answers are defensible, the
   question says which the course uses.
4. Re-read every lesson as a learner: unambiguous answers, true explanations, hints that stop short of the answer,
   wrong-option `why` that addresses a real misconception, pool items with new stories.
5. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe, invented names,
   no real people. Technology names (Git, GitHub, GitLab) are fine when teaching the tool.
6. Do not edit files outside your units. Do not change ids. Do not run git commands in the project repository (the
   scratch repositories made by `tools/gitrun.mjs` are separate and fine). Do not run the whole-repo verifier.
