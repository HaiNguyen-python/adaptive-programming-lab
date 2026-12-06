# The runner that CI workflow items are checked on (tools/devopsrun.mjs builds it the first time it is needed).
# GitHub's ubuntu-latest runner is Ubuntu 24.04 with user "runner" and python3; this image has the same base, user,
# bash and python3 (3.12 from Ubuntu), and git. It has none of the many other tools GitHub installs: a step that needs
# them cannot be checked.
FROM ubuntu:24.04
RUN userdel -r ubuntu \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 git ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && useradd -m -s /bin/bash runner \
 && mkdir -p /home/runner/work/app/app && chown -R runner:runner /home/runner/work
ENV LANG=C.UTF-8 TZ=UTC
USER runner
WORKDIR /home/runner/work/app/app
