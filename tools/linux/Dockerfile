# The Linux the Linux course is checked against (tools/linuxrun.mjs builds it the first time it is needed).
# Ubuntu, because it is the Linux most learners meet first. One ordinary user, "ada", with a home folder, sudo rights
# and the usual Ubuntu groups, so that "Permission denied" and sudo behave as on a learner's own computer.
# Two languages are installed (US English and C) so the checker can make sure no answer depends on the language
# settings of the computer (for example the order that sort and ls use).
FROM ubuntu:24.04
RUN userdel -r ubuntu \
 && apt-get update \
 && apt-get install -y --no-install-recommends sudo locales \
 && rm -rf /var/lib/apt/lists/* \
 && sed -i 's/^# *en_US.UTF-8 UTF-8/en_US.UTF-8 UTF-8/' /etc/locale.gen && locale-gen \
 && useradd -m -s /bin/bash -G sudo ada \
 && echo 'ada ALL=(ALL:ALL) NOPASSWD: ALL' > /etc/sudoers.d/ada && chmod 0440 /etc/sudoers.d/ada
ENV LANG=en_US.UTF-8 TZ=UTC
USER ada
WORKDIR /home/ada
