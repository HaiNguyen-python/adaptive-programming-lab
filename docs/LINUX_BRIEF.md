# Linux Command Line course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool). This brief adds what
is specific to the course `linux` (`content/linux/`, lesson ids start with `linux-`). The reference lesson for structure,
tone and level of detail is `linux-terminal` in `content/linux/u1-first-steps.js`: copy its shape.

The course teaches the Linux command line (bash) to complete beginners: no programming knowledge is assumed. The course
language is `shell`. The browser has no terminal, so, like the Java and C courses, the course has **no `write` tasks**:
lessons use `teach`, `mcq`, `predict`, `fill`, `order` and `spot`. There are no `trace` steps.

Every command and every line of output a learner sees is checked on a **real Linux**: Ubuntu 24.04 in Docker, run by
`tools/linuxrun.mjs` through the content verifier. Docker must be running.

## 1. The Linux every item runs in

Each item runs in a brand-new, identical computer. Nothing carries over from one item to the next.

- User **`ada`**, home folder **`/home/ada`**, computer name **`camp`**. `whoami` prints `ada`, `hostname` prints `camp`,
  `pwd` at the start prints `/home/ada`. `id` prints `uid=1000(ada) gid=1000(ada) groups=1000(ada),27(sudo)`.
- The real prompt is `ada@camp:~$`. In code we write only `$ ` before a command (lesson 1 explains this once).
- `ada` may use `sudo` (it is in the `sudo` group). In these transcripts sudo never asks for a password; on a real
  computer it asks for **your own** password the first time (the typed characters are not shown). Say that in text
  whenever sudo appears in a lesson for the first time.
- No network: never run `apt`, `curl`, `wget`, `ping`, `ssh`. You may name them in text (and in mcq options), for example
  "`sudo apt install tree` installs a program", but they never appear in code that runs.
- The home folder starts with only the hidden files Ubuntu puts there (`.bashrc`, `.profile`, `.bash_logout`).
  Commands start in `/home/ada`. Files are made with `touch`, `mkdir`, `echo text > file`, `printf 'a\nb\n' > file`.
- The terminal is 80 columns wide, so `ls` prints names in columns separated by two spaces, and puts quotes around
  names with spaces (`'my notes.txt'`), exactly as a real terminal does. When a column would start at a multiple of 8
  characters, `ls` puts a tab there instead of spaces; code may not contain tabs, so choose other names.
- Standard input is closed: a command that waits for typing (`cat` with no file, `read`) gets nothing at once.
  Interactive programs (`less`, `man`, `nano`, `top`, `vim`) must never run; describe them in text instead.
- All commands of one item run **in one shell, one after another**, so `cd` and variables carry over to the next command,
  just like in a terminal.

### Hidden setup and checks

- `setup: ['mkdir camp', "printf 'tent\\nrope\\n' > camp/list.txt"]` runs silently before the item. It must succeed.
  **The learner cannot see setup**: the prompt or an earlier line of the transcript must tell them what exists
  ("The folder `camp` holds `list.txt` with two lines: `tent` and `rope`."), or the transcript shows it with `ls` or `cat`.
- `check: ['ls camp']` (fill, order, spot only) runs hidden commands after the shown ones. Their output is part of the
  result, which tells apart answers that print nothing (`mkdir`, `mv`, `cp`, `chmod`). Use it whenever the shown commands
  print nothing and a wrong chip would otherwise look the same.

## 2. Item rules (how the checker reads them)

- **Transcripts** (`teach`, `mcq` with `code`, `worked`): `code` is an array of lines. A line starting with `$ ` is a
  command; the lines after it, up to the next command, are exactly what it prints (output and errors together). Show the
  output of EVERY command; a command that prints nothing has no lines after it. Display-only code without any `$ ` line
  (for example the contents of a script file) needs `norun: true`; prefer showing it with `$ cat file` instead.
- **`predict`**: `code` is a transcript whose **last** command shows no output; `answer` is what that last command prints
  (array of lines for several lines). Earlier commands show their real output (or none). The app asks "What does the last
  command print?". Wrong `options` (2 or 3) must be what a real misconception would produce and must differ from the
  real output. A **typed** predict (no `options`) must have an answer with single spaces only: no column output of `ls`,
  no padded `wc` or `uniq -c` output (the checker refuses it). Give `options` for those.
- **`fill`**: `code` lines are commands (no `$ `) with `___` blanks; `blanks` and `bank` as in the guide; `output` is
  what all the commands print together ("" if nothing, and then add `check`). The checker runs **every wrong combination
  of chips** and fails the item if one gives the same result (output, exit statuses and `check` output). A distractor
  must be wrong in a way a learner could believe, and must not do something harmful on a real computer.
- **`order`**: `lines` are commands in the right order (3 to 6), `output` as for fill. Unless `strict: true`, every other
  order is run and must give a different result (or be listed in `alt`). Use `strict: true` when another order would
  also work but teaches a worse habit.
- **`spot`**: `code` lines are commands (2 to 6, no empty lines), one wrong. `bugLine`, `fix`, and `expect` = what the
  fixed commands print together. The buggy version must give a different result. Add `error: 'shell'` when a buggy
  command fails (non-zero exit status), and leave it out when the bug is a command that works but does the wrong thing.
- `allowFail: true` (fill, order, spot) when the right answer itself contains a failing command (rare).

Try every command before you write it down, and copy the real output:

```
node tools/linuxrun.mjs "mkdir camp" "cd camp" "touch a.txt" "ls -l"
node tools/linuxrun.mjs "printf 'b\na\n' > list.txt" -- "sort list.txt"    # commands before -- are silent setup
```

It also warns when the output depends on the computer's settings. Every item runs twice: English language settings with
umask 022, then C language settings with umask 002. `$?` carries over from one command to the next, as in a terminal.

## 3. Keep every output true on the learner's computer

The checker compares with real Ubuntu, but a learner may use another Linux, a Mac or another language setting. So:

- **Names**: files and folders in lowercase letters, digits and `-` or `_` inside the name (`camp`, `list.txt`,
  `day-2.txt`). No capital letters, no names that start with `.`, `-` or `_` (except when teaching hidden files), no
  spaces (except when teaching quotes). The order of `ls` and `sort` then is the same everywhere; the checker also runs
  every shown answer with a second language setting and fails it if the output changes.
- **Not deterministic, never show the output of**: `date`, `cal`, `uptime`, `ps`, `top`, `free`, `df`, `du`, `uname -r`,
  `history`, `echo $$`, `$RANDOM`, `ls` of system folders (`/`, `/usr/bin`, `/etc`), `cat /etc/os-release`, `ip`, `env`
  (whole list), job control (`&`, `jobs`, `kill`, `fg`). Teach those in text and mcq.
- **Permissions of new files** depend on the umask: `-rw-r--r--` on macOS, WSL and most servers (022), `-rw-rw-r--` on a
  normal Ubuntu desktop (002). Before showing `ls -l` of a file or folder the commands made, set its permissions with
  `chmod` (in setup or in the transcript). The checker fails output that changes with the umask.
- **`ls -l` dates**: write them in the real format (`Mar  3 10:15`; two spaces before a one-digit day). The checker
  ignores the date and time, nothing else. Sizes, owners, links and `total` are compared.
- Do not show `ls -l` / `ls -la` / `ls -ld` of the home folder itself (`.` in `/home/ada`), of `..` there, of `/` or `/tmp`:
  in Docker those show 1 link, which never happens on a real disk (the checker fails it). Make a folder first and look inside it.
- **`find` and `grep -r`** print files in the order the disk stores them, which differs between computers. Show them with
  one result only, or (from the pipes unit on) pipe them into `sort`.
- Never quote an error message from a command that differs between systems (for example the "command not found"
  message: Ubuntu often adds suggestions). Say it in words ("the shell says it cannot find that command"). The messages of
  `ls`, `cd`, `cat`, `rm`, `cp`, `mv`, `chmod` (like `No such file or directory`, `Permission denied`) may be shown;
  `mkdir` messages use curly quotes (‘box’) that change with the language setting, so describe those in words.
- macOS uses different versions of some tools: say once, where it matters, that some outputs look a little different on
  a Mac. Never claim a Mac or Windows output you did not check.

## 4. True statements (check each one you make)

The checker proves outputs, not prose. Say only what is true for bash on Ubuntu, and keep claims modest:
- `rm` deletes at once: there is **no trash can** and no undo. `rm -r` deletes a folder and everything in it.
  `rmdir` removes only empty folders. `mv` and `cp` replace an existing file of the same name **without asking**;
  `-i` asks first. `>` empties a file before writing; `>>` adds to the end.
- Linux names are **case-sensitive** (`Notes.txt` and `notes.txt` are two files). Hidden files start with `.`;
  `ls -a` shows them; `*` does not match them.
- The **shell** expands wildcards (`*`, `?`, `[abc]`) before the command runs; a pattern that matches nothing is left as
  it is (bash default). `~` is your home folder, `.` the current folder, `..` the parent, `/` the root.
- An absolute path starts with `/`; a relative path starts from the current folder. `cd` with nothing goes home; `cd -`
  goes back and prints the folder.
- Exit status `0` means success; any other number means a problem. `&&` runs the next command only after success, `||`
  only after a failure, `;` always. `$?` holds the last exit status.
- Output (standard output) and error messages (standard error) are two streams. `>` sends only output; `2>` sends errors;
  `> file 2>&1` sends both (order matters). `/dev/null` throws output away.
- `uniq` removes only duplicate lines that are **next to each other** (so `sort` first). `sort -n` sorts by number.
  `grep` is case-sensitive unless `-i`. `wc -l` counts lines.
- Permissions: `r`, `w`, `x` for the owner, the group and others. On a folder, `x` means you may enter it and `r` that you
  may list it. Numbers: r=4, w=2, x=1 (so `755` is `rwxr-xr-x`, `644` is `rw-r--r--`, `600` is `rw-------`).
- **root** is the administrator (user id 0) and may do almost anything. `sudo` runs ONE command as root after asking
  for your own password; Ubuntu remembers it for a few minutes. Use sudo only when a command needs it, never with a
  command you do not understand, and never paste commands from strangers. `sudo rm -r` on system folders can break
  the computer: say so plainly, never show it running.
- Running a script: `bash script.sh`, or make it executable (`chmod +x`) and run `./script.sh`. The `./` is needed
  because the current folder is not in `PATH`. The first line `#!/bin/bash` (the **shebang**) says which program runs it.
- Variables: `name=Ari` with **no spaces** around `=`; `$name` reads it; double quotes keep `$name` working, single
  quotes print it as it is. `export` passes a variable to programs started from this shell. `$1`, `$2` are the script's
  arguments, `$#` how many there are.

## 5. Style

All rules of the content guide apply (no contractions, no em dashes, `inline code`, children-safe, many cultures,
invented names, limits). Additionally:
- Code lines at most 48 characters where possible (64 is a hard limit), and at most 12 lines in a block. Output lines
  count too: keep file names short so `ls -l` lines stay narrow.
- Themes: camping, school, pets, music, sport, space, cooking, a robot club. Never anything about hacking, breaking into
  computers, or other people's files. Security is taught as care ("least privilege"), not as attack.
- Introduce each command in **bold** or as `code` once, with what it stands for when that helps (`pwd`: print working
  directory, `ls`: list, `cd`: change directory, `mkdir`: make directory, `cp`: copy, `mv`: move, `rm`: remove,
  `wc`: word count, `chmod`: change mode).
- No idea before the syllabus teaches it. In particular no pipes `|` and no `>` before unit 5 (setup may use anything).
  Wildcards from `linux-wildcards` on. Variables from `linux-variables` on.

## 6. Lesson shape

Each lesson: 9 to 12 steps, 2 to 4 teach cards (most with a real transcript), at least 5 practice items with at least one
`predict`, one `fill` and one `order` or `spot`; a `worked` example (a transcript, a different problem from every item,
3 to 5 labelled steps); a pool of **10** check items (`mcq`, `predict`, `fill`, `spot`; new stories and values; the 5
most representative first; at least 4 are `fill`s or typed `predict`s). Every `fill` and `order` in `steps` has exactly 2
hints (general, then more specific, never the answer). Every wrong mcq option has a `why`.

## 7. Syllabus (ids are fixed; saved progress depends on them)

### Unit 1, First steps in the terminal: `u1-first-steps.js` (`linux-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-terminal` | The terminal and the prompt | running commands in the terminal | DONE (reference lesson) |
| `linux-commands` | Commands, options and arguments | the parts of a command | `command -option argument`; `ls`, `ls -l`, `ls -a` briefly (details in unit 2); short options combine (`-la`); long options (`--all`); arguments are separated by spaces; `echo` with several arguments |
| `linux-quoting` | Quotes and spaces | how the shell splits words | spaces separate words, so `echo a   b` prints `a b`; quotes keep spaces (`"a   b"`); a name with a space needs quotes or `\ `; single vs double quotes in simple words (full story with variables later); `#` starts a comment |
| `linux-help` | Getting help and working fast | help and shortcuts | `type cd` (a shell builtin), `which ls` (`/usr/bin/ls`, may be `/bin/ls` elsewhere), `--help` and `man` (described: `q` quits), Tab completion, the up arrow for earlier commands, Ctrl+C stops a command, `clear` |

### Unit 2, Finding your way: `u2-finding-your-way.js` (`linux-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-pwd-ls` | Where am I? pwd and ls | the working folder | folders and files as a tree; `pwd` (print working directory), the home folder `/home/ada`; `ls` and `ls folder`; `ls -F` marks folders with `/` |
| `linux-paths` | Paths: absolute and relative | naming any file | the root `/`; absolute paths; relative paths from the working folder; `~`, `.` and `..`; `ls ../other` |
| `linux-cd` | Moving around with cd | changing folders | `cd folder`, `cd ..`, `cd` alone and `cd ~` go home, `cd -` goes back (and prints where), `cd` into a missing folder fails; `pwd` to check |
| `linux-ls-details` | Hidden files and details | reading `ls -a` and `ls -l` | hidden names start with `.`; `ls -a` (also `.` and `..`); `ls -l` columns: type (`d` or `-`), permissions (only named, unit 6 explains), links, owner, group, size, date, name; `ls -lh`; `ls -r`, `ls -t` named |

### Unit 3, Working with files: `u3-working-with-files.js` (`linux-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-create` | Making files and folders | creating | `mkdir`, `mkdir -p a/b/c`, `mkdir` fails when it exists or the parent is missing, `touch` (new empty file; on an existing file only the time changes) |
| `linux-copy-move` | Copy, move and rename | `cp` and `mv` | `cp a b`, `cp file folder/`, `cp -r` for folders, `mv` to move and to rename, both replace an existing file without asking, `-i` asks |
| `linux-remove` | Deleting safely | `rm` and `rmdir` | `rm file`, `rmdir` (empty folders only), `rm -r folder`, `rm -i`; no trash can, no undo; look with `ls` before you delete; never `rm -r` a folder you have not checked |
| `linux-wildcards` | Wildcards: many files at once | globbing | `*`, `?`, `[abc]`; `*.txt`; the shell expands the pattern before the command runs (`echo *.txt` shows it); hidden files are not matched; a pattern that matches nothing stays as it is |

### Unit 4, Reading and searching text: `u4-reading-text.js` (`linux-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-read-files` | Reading files: cat, head and tail | showing file contents | `cat` (one or more files), `head -n 3`, `tail -n 2`, defaults of 10 lines named; `less` described (space, `q`) |
| `linux-grep` | Finding lines with grep | searching text | `grep word file`; case-sensitive; `-i`, `-n`, `-v`, `-c`; quotes for a phrase with spaces; `grep -r word folder` (one result, or say the order may vary) |
| `linux-count-sort` | Counting and sorting | `wc`, `sort`, `uniq` | `wc -l`, `-w`, `-c`; `sort`, `sort -r`, `sort -n` (and why plain sort puts `10` before `9`); `uniq` only removes neighbours, so the lines must be sorted first. Pipes and `>` come in unit 5, so here use `sort -u`, or `uniq` on a file that is already sorted |
| `linux-find` | Finding files with find | searching folders | `find . -name "*.txt"` (quotes stop the shell from expanding the pattern), `-type f`, `-type d`, `find folder`; one result per item or say the order may vary |

### Unit 5, Pipes and redirection: `u5-pipes-and-redirection.js` (`linux-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-redirect` | Saving output: > and >> | redirection | `>` makes or empties a file, `>>` adds to the end, `<` reads from a file (`wc -l < f` prints just the number); danger of `>` on the wrong file |
| `linux-pipes` | Pipes: joining commands | joining commands with pipes | the output of one command becomes the input of the next; `sort f \| uniq`, `grep x f \| wc -l`, `sort -n f \| tail -n 1`, `ls \| wc -l`, `find ... \| sort`; each command does one small job |
| `linux-streams` | Output and errors | stdout and stderr | two streams; why an error still shows after `> file`; `2>` errors to a file; `2>/dev/null`; `> all.txt 2>&1`; `&>` named |
| `linux-exit-status` | Did it work? Exit status | success and failure | `echo $?` after success (0) and failure (not 0), `&&`, `||`, `;`, `mkdir x && cd x` |

### Unit 6, Users, permissions and sudo: `u6-permissions-and-sudo.js` (`linux-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-users` | Users and groups | who you are | `whoami`, `id`, `groups`; users, groups, user ids; `root` (id 0) is the administrator; each user has a home folder under `/home`; `grep ada /etc/passwd` shows one line (name, id, home, shell) |
| `linux-permissions` | Reading permissions | `rwx` | the 10 letters of `ls -l`: type, then owner, group, others; `r`, `w`, `x` for files and for folders; `Permission denied` (try `cat /etc/shadow`: never show its contents) |
| `linux-chmod` | Changing permissions with chmod | `chmod` | `chmod u+x`, `g-w`, `o-r`, `a+r`; numbers 4, 2, 1 and `755`, `644`, `600`; a script made in `setup` cannot run with `./` until it has `x`; give only the rights that are needed |
| `linux-sudo` | sudo: acting as the administrator | `sudo` and least privilege | why some files belong to root; `sudo whoami` prints `root`; `sudo` asks for your own password (not shown here) and remembers it for a few minutes; `ls /root` fails, `sudo ls /root` works; `sudo touch /opt/note`; `sudo chown`; installing programs needs sudo (`sudo apt install tree`, in text only); never run sudo with a command you do not understand |

### Unit 7, Variables and scripts: `u7-variables-and-scripts.js` (`linux-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `linux-variables` | Variables and the environment | storing values | `name=Ari` (no spaces around `=`), `echo $name`, `"$name"` vs `'$name'`, `${name}s`; environment variables `HOME`, `USER`, `PATH` (show `echo $HOME`, `echo $USER`; `PATH` is a list of folders separated by `:`); `export` |
| `linux-first-script` | Your first shell script | scripts | a script is a text file of commands (made in setup with `printf`, shown with `cat`); the shebang `#!/bin/bash`; `bash hello.sh`; `chmod +x` and `./hello.sh`; why `./` |
| `linux-script-args` | Scripts with arguments | `$1`, `$2`, `$#` | arguments after the script name; `"$1"` keeps spaces; `$#` counts; a default message when an argument is missing (simple `if [ -z "$1" ]`, introduced as a pattern) |
| `linux-script-logic` | Decisions and loops | `if` and `for` | `if [ -f file ]; then ... fi`, `else`; `[ -d folder ]`; `for f in *.txt; do ... done`; `for n in 1 2 3`; short scripts only |

### Unit 8, Capstone: a camp helper: `u8-capstone.js` (`linux-u8`)
Three build lessons for one small project ("the robot club's camp files"). They introduce nothing new.
| id | title | concept | scope |
|---|---|---|---|
| `linux-capstone-1` | Capstone 1: organise the files | folders, moving, wildcards | `mkdir -p`, `mv` with wildcards, `ls`, `find ... \| sort`, checking before deleting |
| `linux-capstone-2` | Capstone 2: answers from a log | searching and pipes | `grep`, `sort`, `uniq -c`, `wc -l`, `head`, pipes, saving a report with `>` |
| `linux-capstone-3` | Capstone 3: a backup script | scripts and permissions | a script with a variable, an argument, `if`, `for`, `cp`, `chmod +x`, run it; end with an encouraging teach card on what to learn next (`ssh` to other computers, package managers, the Git course here); no claims about jobs or pay |

## 8. Before you report

1. `node tools/verify-content.mjs --unit linux-uN` ends with **0 errors and 0 warnings** (use `--lesson <id>` while
   working: it is faster).
2. Every output comes from real runs (`node tools/linuxrun.mjs ...`), not from memory.
3. Every statement is true (section 4). Where two answers are defensible, the question says which the course uses.
4. Re-read every lesson as a beginner: unambiguous answers, true explanations, hints that stop short of the answer, wrong
   options with a `why` that addresses a real misconception, pool items with new stories, setup always explained.
5. Do not edit files outside your unit. Do not change ids, `content/linux/index.js` or the unit's `id`, `title`, `blurb`.
