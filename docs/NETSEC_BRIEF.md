# Network and Cloud Security course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it), then `docs/SECURITY_BRIEF.md` (the Foundations course this one builds
on: its rules in sections 2 to 4 apply here unless this brief says otherwise), `docs/LINUX_BRIEF.md` sections 1 to 3
(transcript format, used for the few real-command items) and `docs/DSA_BRIEF.md` section 1. Reference lessons:
`content/security/u6-spotting-trouble.js` (logs and detection, the level this course starts from) and
`content/security/u7-safer-systems.js` (`sec-network-rules`: first-match firewall rules with `ipaddress`; do not
contradict it). Read `docs/APPSEC_BRIEF.md` sections 1 and 5 too: the ethics rules and shared facts are the same.

This course is `netsec` (`content/netsec/`, lesson ids start with `ns-`, unit ids `ns-u1` to `ns-u8`), title
"Network and Cloud Security", course language **Python** (`lang: 'python'`). Level: **Professional** (field
Cybersecurity; Beginner = the Python and Linux courses, Foundations = the `security` course).

## 0. Why this syllabus (what employers expect)

Adverts for junior SOC analysts, security engineers, cloud security and detection engineers ask for: solid **network
fundamentals** (packets, TCP states, DNS, HTTP) so traffic and logs make sense; **TLS and PKI** (read a certificate,
explain a chain error, plan renewal); **segmentation and firewall rules** (write, read and clean them up);
**log analysis and detection engineering** (parse logs, write and tune rules, measure false positives); **intrusion
detection** ideas (signatures, anomalies, flows); **cloud security** (shared responsibility, IAM policy evaluation, least
privilege, storage exposure, secrets and keys); **zero trust**; **incident response** (playbooks, timelines, evidence);
and **threat intelligence** (IOCs, MITRE ATT&CK mapping). Frameworks behind this picture: the NICE Workforce Framework
defensive and incident response work roles, NIST SP 800-207 (zero trust), NIST SP 800-61 (incident handling), MITRE
ATT&CK and the Sigma rule format. The syllabus goes from the wire upward (packets, then TLS, then network controls), then
to watching (logs, detection, IDS), then to the cloud, then to responding, and ends with a capstone that is one small
incident, end to end.

What the learner already knows (do not re-teach; one sentence and the lesson title): everything in `security`
(especially `sec-logs`, `sec-detection-rules` with a sliding window, `sec-rate-limiting`, `sec-incident-response` with
its six steps, `sec-secrets`, `sec-network-rules` with first match and default deny, `sec-integrity-hmac`,
`sec-symmetric-public`), and the Linux course (files, `grep`, pipes, permissions, `sudo`). Python level: functions,
dicts, lists, comprehensions, `try` / `except`, bytes vs str, f-strings. This course is **deeper**: bytes on the wire with
`struct`, a TCP state machine, certificate chains, rule shadowing, Sigma-like rules, precision and recall, IAM
evaluation with deny precedence, envelope encryption, ATT&CK mapping.

## 1. Ethics and safety (non-negotiable; say it in `ns-layers` and in every lesson about an attack)

- **Defensive and educational only.** The learner is the analyst or engineer who builds controls, watches and
  responds. Every attack technique appears as **what the defender sees** (packets, log lines, flow records) together
  with the control that stops it and the rule that detects it.
- No network code at all: no `socket` connections, no scanners, no packet sending, no brute forcing. Port scans,
  password spraying, beaconing, DNS tunnelling and exfiltration appear only as **invented records to detect**. Never
  give working steps against real systems, evasion of detection or logging, malware, or real infrastructure.
- Never use real IOCs (real malicious domains, hashes or addresses), real companies, real breaches or real threat
  group names. Invented IOCs use documentation addresses and `.example` / `.test` names.
- Say once per attack-related lesson (vary the wording): "Only test or monitor systems you own or have written
  permission to work on." `ns-layers` adds: capturing traffic on a network you do not run can be against the law and
  against people's privacy; at work it needs authorisation.
- **Mixed-age audience**: calm tone, no fear, no "hacker" glamour, no violence words ("kill chain" is not used; use
  ATT&CK tactics). The other side is "an attacker" or "someone". Stories are workplace-friendly and invented: the
  network of a sports league, a school robot club's cloud project, a library's web servers.

## 2. Python rules (in addition to SECURITY_BRIEF section 2 and DSA_BRIEF section 1)

Checked with CPython 3.15 by `node tools/verify-content.mjs`, run for learners in **Pyodide 0.26.4 (Python 3.12.1)**.
Allowed modules:

| module | use for | notes |
|---|---|---|
| `struct` | packing and parsing headers: `"!BBHHHBBH4s4s"` (IPv4, 20 bytes), `"!HHIIBBHHH"` (TCP, 20 bytes), `"!HHHH"` (UDP), `"!HHHHHH"` (DNS header, 12 bytes) | always network byte order `!` |
| `ipaddress` | `ip_address` (also from 4 bytes), `ip_network`, `in`, `subnet_of`, `.packed`, `num_addresses` | **never print `.is_private`, `.is_global`, `.is_reserved`** (they differ between 3.12.1 and 3.15 for some addresses); use explicit networks |
| `re` | log parsing with named groups `(?P<src>...)` | |
| `json` | events and policies; print with `sort_keys=True` | |
| `collections` | `Counter`, `defaultdict`, `deque` | print `Counter` via `sorted(c.items())` or `most_common` with no ties |
| `statistics` | `mean`, `pstdev`, `median` | always `round(x, 2)` |
| `math` | `log2` (entropy) | round results |
| `fnmatch` | `fnmatchcase` only (IAM wildcards) | `*` also matches `/`, as in cloud resource names; avoid `[` `]` in patterns |
| `hashlib`, `hmac`, `base64` | evidence hashes (`sha256`), toy signatures | no `pbkdf2_hmac` / `scrypt` (missing in Pyodide) |
| `datetime` | only `datetime.fromisoformat("2026-03-05T10:00:01Z")`, `timedelta`, `timezone(timedelta(hours=2))` for timeline normalisation | never `now()` / `today()`; print with `.isoformat()` |
| `string`, `bisect` | | |

Banned: `socket`, `ssl` (missing in Pyodide), `os`, `sys`, `subprocess`, `time`, `random`, `secrets` output values,
`urllib.request`, `http.client`, `asyncio`, `select`.

### 2.1 Code shape and data

- Snippets at most 12 lines (14 hard), lines at most 40 characters where possible, 48 warns, 64 fails. Shared
  constants (packet bytes, log lists, policies) go at the top of the unit file and are spread into `code`, like `PETS`
  in `content/security/u4-safe-input-output.js`. Real log formats are long: show them **in teach text** (inline code)
  and use the compact course formats below in code.
- Addresses: documentation ranges `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` for "outside"; private
  `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` for "inside"; IPv6 documentation `2001:db8::/32`. `169.254.169.254`
  only as "the cloud metadata address". Domains: `example.com`, `example.org`, names ending `.example` / `.test`.
- Times: integer seconds in detection lessons; ISO 8601 UTC strings ending in `Z` in incident timelines.
- Values that are floats are rounded before printing; ties in sorting are broken by a second key.

### 2.2 Compact course formats (both writers use exactly these)

- **Auth log**: `"100 fail mia 203.0.113.5"` and `"130 ok mia 203.0.113.5"` (time, result, user, source).
  The real `sshd` line (`Failed password for mia from 203.0.113.5 port 52100 ssh2`) appears in teach text and as a
  parsing exercise split over a list, never as one code line over 64 characters.
- **Web log**: `"100 203.0.113.5 GET /login 401"` (time, source, method, path, status).
- **Firewall log**: `"100 DROP tcp 198.51.100.7 10.0.0.5:22"` (time, action, protocol, source, destination:port).
- **Flow record**: `{"t": 100, "src": "10.0.0.5", "dst": "198.51.100.7", "dport": 443, "bytes": 1200}`.
- **Normalised event** (unit 4 on): `{"t": 100, "kind": "auth", "result": "fail", "user": "mia", "src": "203.0.113.5"}`.
- **Firewall rule**: `{"action": "allow", "proto": "tcp", "src": "0.0.0.0/0", "dst": "10.0.1.0/24", "ports": (443, 443)}`;
  evaluated top to bottom, first match wins, default deny (as in `sec-network-rules`).
- **Detection rule (Sigma-like)**: `{"id": "R1", "title": "...", "match": {"kind": "auth", "result": "fail"}, "group_by": "src", "threshold": 5, "window": 60}`.
  Real Sigma is YAML (fields `title`, `logsource`, `detection` with `selection` and `condition`, `level`): show it in a
  norun card only.
- **IAM policy**: `{"Statement": [{"Effect": "Allow", "Action": ["storage:GetObject"], "Resource": ["bucket/photos/*"]}]}`
  with an optional `"Condition": {"IpAddress": {"source_ip": "10.0.0.0/8"}}` or `{"Bool": {"mfa": True}}`. Invented
  service prefixes (`storage:`, `compute:`, `keys:`); real names (`s3:GetObject`, `arn:aws:s3:::bucket/*`) only in a
  norun card.
- **ATT&CK mapping**: `{"T1110.003": "Password Spraying"}` with tactic ids such as `TA0006` (Credential Access).

## 3. Real commands: verified transcripts (design for docs/VERIFY_TOOLS.md)

Commands such as `openssl`, `nft`, `iptables`, `ss`, `dig`, `tcpdump`, `curl`, `ssh` cannot run for learners. They may
appear only as transcripts that were **run for real** and whose output is checked. Facts found while planning:

- The Linux course image (`tools/linux/Dockerfile`, Ubuntu 24.04) has **none** of `openssl`, `nft`, `iptables`, `dig`,
  `curl`, `ssh-keygen`, `tcpdump`. The verification tooling (being documented in `docs/VERIFY_TOOLS.md`, not present
  when this brief was written) needs an image with at least `openssl` and `nftables` (and `iptables` if used),
  `--network none`, and `--cap-add NET_ADMIN` for firewall items (rules then apply only to the container's own
  namespace).
- `nft list ruleset` indents with **tabs**, and content code may not contain tabs: the tool must normalise tabs to
  spaces, or items use `iptables -S` (which prints rules as one-line commands, no tabs) instead.
- `openssl x509 -noout -ext subjectAltName` prints a header line that ends with a space; content code may not have
  trailing spaces, so the tool must ignore trailing spaces (as the Git checker does).
- Not deterministic, never show the output of: key and certificate generation, serial numbers, dates, fingerprints of
  freshly made certificates, `-text` dumps, `ss`, `ip addr`, anything with a time. Deterministic and good to show:
  `openssl x509 -noout -subject`, `-issuer`, `-checkhost NAME`, `-checkend SECONDS` (with a certificate made in setup
  with a fixed lifetime), `openssl verify -CAfile ca.pem leaf.pem` (`leaf.pem: OK`), `sha256sum` of a file made in
  setup, `nft list chain ...` or `iptables -S` after adding rules.

Rules for writers:
1. Until `docs/VERIFY_TOOLS.md` exists and says how items are marked and checked, show real commands only as norun
   cards with **commands only, no output lines**, marked `norun: true` and `lang: 'shell'`. **Never** set
   `shell: true` (in a non-shell course that sends the item to the Git checker). Never write output from memory.
2. When `VERIFY_TOOLS.md` exists, follow its field names exactly. The intended contract (to agree with its author): the
   Linux transcript format of LINUX_BRIEF section 2 (`$ ` lines, `setup` hidden commands that the prompt explains),
   run in the security-tools image. Planned transcript items (at most one or two per lesson, only in teach, mcq and
   worked): `ns-chains-trust` (subject, issuer, verify OK, verify without the CA fails, described in words),
   `ns-pki-operations` (`-checkend`, `-checkhost`), `ns-host-firewall` (add rules, list them), `ns-evidence`
   (`sha256sum`, which already works in the Linux course image).
3. Required item kinds (`predict`, `fill`, `write`) are always Python, so every lesson is complete without transcripts.

## 4. Shared conventions and item guidance

- Story world: the **Northfield Sports League** network (offices `10.0.1.0/24`, servers `10.0.2.0/24`, guest Wi-Fi
  `192.168.50.0/24`, public web server `10.0.3.10` behind the edge firewall, site `league.example`) and its cloud project
  "league-cloud" (buckets `bucket/photos`, `bucket/results`, `bucket/backups`). Staff: `mia`, `leo`, `ana` (admin),
  `kenji`, `amara`, `sofia` (invented, many cultures).
- Decision functions deny by default and return `True` / `False` or `(bool, "reason")`; reasons are short lowercase
  phrases (`"explicit deny"`, `"no matching allow"`).
- Lesson shape exactly as SECURITY_BRIEF section 4: 9 to 12 steps, 2 to 4 teach cards first, at least 5 practice items
  with at least one `predict`, one `fill`, one `order` or `spot`, and a final `write`; two hints on every `fill`,
  `order`, `write`; `explain` everywhere; a `worked` example of a different problem; a pool of **10** (mcq, predict,
  fill, spot; new stories and values; at least 4 fills or typed predicts; the 5 most representative first).
- **See, stop, spot** pattern for every threat: what the defender sees in data -> the control that stops it -> the
  rule that detects it -> its false positives.
- `spot` items: "tap the line a reviewer would flag" (an `allow any` rule above a deny, `"Action": "*"`, a rule window
  in minutes instead of seconds, a timeline sorted as local time).
- Terms bolded once in the lesson that owns them (owner marked "glossary" in the syllabus): **encapsulation**,
  **flags**, **handshake**, **resolver**, **certificate chain**, **trust store**, **segmentation**, **stateful**,
  **shadowed rule**, **normalisation**, **true positive** / **false positive**, **precision** / **recall**,
  **baseline**, **beaconing**, **shared responsibility**, **implicit deny**, **explicit deny**, **envelope
  encryption**, **policy decision point**, **IOC**, **TTP**, **chain of custody**, **order of volatility**.
- "Real tools" norun cards may name neutrally: Wireshark, tcpdump, Zeek, Suricata, Snort, nftables, iptables, OpenSSL,
  Let's Encrypt and ACME, Sigma, a SIEM (generic), MITRE ATT&CK, STIX and TAXII, and as examples of clouds AWS, Azure
  and Google Cloud (only in norun cards and teach text, never in runnable data, no claims of better or worse).

## 5. Accuracy checklist

**Packets**: IPv4 header 20 bytes without options (version 4 and IHL 5 make the first byte `0x45`); protocol numbers
1 ICMP, 6 TCP, 17 UDP; TTL goes down by one at each router. TCP header 20 bytes without options; data offset is the high
4 bits of byte 12, counted in 32-bit words; flag bits FIN `0x01`, SYN `0x02`, RST `0x04`, PSH `0x08`, ACK `0x10`,
URG `0x20`, ECE `0x40`, CWR `0x80`. Ports: 22 SSH, 25 SMTP, 53 DNS (UDP and TCP), 80 HTTP, 123 NTP, 443 HTTPS
(HTTP/3 uses UDP 443), 445 SMB, 3389 RDP, 853 DNS over TLS. Ports say what a service usually is, not what it really is.

**TCP** (RFC 9293): handshake SYN, SYN-ACK, ACK; states CLOSED, LISTEN, SYN-SENT, SYN-RECEIVED, ESTABLISHED,
FIN-WAIT-1, FIN-WAIT-2, CLOSE-WAIT, CLOSING, LAST-ACK, TIME-WAIT. A SYN flood fills half-open connections; SYN cookies
and rate limits help. UDP has no handshake, so a source address in UDP is easy to fake (why reflection attacks use it:
words only).

**DNS**: 12-byte header (id, flags, qdcount, ancount, nscount, arcount); QR bit `0x8000`, RD `0x0100`, RA `0x0080`,
RCODE is the low 4 bits (0 NOERROR, 3 NXDOMAIN). QNAME is length-prefixed labels ending with a zero byte. Types A 1,
NS 2, CNAME 5, MX 15, TXT 16, AAAA 28; class IN 1. DNSSEC protects **integrity and origin** of answers, not privacy;
DNS over TLS (port 853) and DNS over HTTPS protect privacy on the way to the resolver.

**HTTP**: request line, headers, blank line (`\r\n\r\n`), body; `Host` is required in HTTP/1.1; header names are
case-insensitive. Request smuggling: two servers disagreeing on where a request ends (words only).

**TLS and PKI**: TLS 1.3 (RFC 8446) handshake: ClientHello (with a key share), ServerHello, then encrypted
EncryptedExtensions, Certificate, CertificateVerify, Finished. TLS 1.0 and 1.1 are deprecated (RFC 8996); TLS 1.2 is
still acceptable with modern settings. TLS gives confidentiality, integrity and **server** authentication (client too
with mutual TLS); forward secrecy comes from ephemeral key exchange. Hostnames are checked against the **Subject
Alternative Name** (SAN); browsers do not use the Common Name for this. A wildcard matches exactly one leftmost label:
`*.league.example` matches `www.league.example`, not `league.example` and not `a.b.league.example`. A chain goes leaf ->
intermediate(s) -> a root in the **trust store**; servers send the leaf and intermediates, not the root. Revocation:
CRLs and OCSP; support differs and is changing, so say "revocation checking is unreliable, which is one reason
certificate lifetimes are getting shorter". Maximum lifetimes of public certificates are being cut in steps from 2026
(CA/Browser Forum): teach "automate renewal (ACME)", no exact day counts. Certificate Transparency logs let owners spot
certificates issued for their names. HTTPS protects data on the way, not on the server.

**Firewalls and segmentation**: first match wins in ordered rule lists (iptables chains, nftables chains,
`sec-network-rules`). A **shadowed rule** can never match because an earlier rule matches everything it would. Stateful
firewalls remember connections, so replies are allowed without a separate rule; stateless rules need both directions.
In AWS for example: security groups are stateful with allow rules only (all rules considered together), network ACLs
are stateless, numbered, first match, with allow and deny: mention as an example in a norun card, not as a universal
law. Egress (outbound) filtering matters as much as inbound. Segmentation limits how far an attacker can move
(lateral movement); it does not stop the first compromise.

**Detection**: a **true positive** is an alert on real bad activity; a **false positive** an alert on harmless
activity; a **false negative** a missed attack. Precision = TP / (TP + FP); recall = TP / (TP + FN). A threshold
trades one against the other. Password spraying = one source, many users, few tries each (T1110.003); brute force = many
tries on one account (T1110.001). Beaconing = regular contact at near-constant intervals (low spread of the gaps), which
regular software updates also produce: a classic false positive. High entropy in DNS labels can hint at tunnelling;
CDN and random-looking legitimate names cause false positives. An IDS detects and alerts; an IPS sits in line and
blocks. Signatures miss new attacks; anomaly detection is noisier.

**Cloud and IAM**: shared responsibility: the provider secures the cloud (buildings, hardware, the hypervisor), the
customer secures what they put in it; the split moves with IaaS, PaaS, SaaS, but **identities, access and data are
always the customer's job**. IAM evaluation (the course model, matching AWS's core logic): start with **implicit
deny**; an **explicit deny** in any applicable policy always wins; otherwise an allow that matches action, resource and
conditions grants access. Guardrails (organisation policies, permission boundaries) limit the maximum: access needs an
allow inside **every** guardrail (an intersection). Real clouds add more cases (resource policies, sessions, cross
account): say "real evaluation has more steps; this is the core". Least privilege: grant from observed use, remove
unused permissions, prefer roles with short-lived credentials over long-lived keys. A public bucket is usually a policy
or ACL with a principal of `"*"`. Envelope encryption: a **data key** encrypts the data; a **key encryption key** that
never leaves the key service encrypts the data key; rotation and access to the key are controlled by policy and logged.

**Zero trust** (NIST SP 800-207): no implicit trust from network location; every request is decided by a **policy
decision point** using identity, device state and context, and enforced by a **policy enforcement point**; least
privilege per session; continuous monitoring. A VPN alone is not zero trust.

**Incident response**: NIST SP 800-61 Revision 3 (2025) describes response through the NIST CSF 2.0 functions (Govern,
Identify, Protect, Detect, Respond, Recover); the older lifecycle (preparation; detection and analysis; containment,
eradication and recovery; post-incident activity) is still widely used and matches the six steps of
`sec-incident-response`. Preserve evidence before cleaning up; record **chain of custody** (who had what, when);
collect in **order of volatility** (RFC 3227: memory and running state before disk, disk before backups); timestamps
in UTC; hash evidence with SHA-256 when collected and before analysis.

**Threat intelligence**: an **IOC** is an observable (address, domain, file hash, URL) linked to malicious activity;
**TTPs** are tactics, techniques and procedures. The Pyramid of Pain: hashes and addresses are easy for an attacker to
change, TTPs are hard, so detections on behaviour last longer. MITRE ATT&CK Enterprise has 14 tactics (TA0043
Reconnaissance, TA0042 Resource Development, TA0001 Initial Access, TA0002 Execution, TA0003 Persistence, TA0004
Privilege Escalation, TA0005 Defense Evasion, TA0006 Credential Access, TA0007 Discovery, TA0008 Lateral Movement,
TA0009 Collection, TA0011 Command and Control, TA0010 Exfiltration, TA0040 Impact). Techniques used in the course:
T1110 Brute Force (.001 Password Guessing, .003 Password Spraying), T1078 Valid Accounts, T1190 Exploit Public-Facing
Application, T1566 Phishing, T1046 Network Service Discovery, T1021.004 Remote Services: SSH, T1071.004 Application
Layer Protocol: DNS, T1048 Exfiltration Over Alternative Protocol, T1530 Data from Cloud Storage, T1552.001 Unsecured
Credentials: Credentials In Files. ATT&CK names change between versions: check each id on attack.mitre.org before use
and write "ATT&CK" ids exactly. Defanging: `203.0.113[.]5`, `hxxp://bad.example`. Traffic Light Protocol 2.0:
`TLP:RED`, `TLP:AMBER`, `TLP:AMBER+STRICT`, `TLP:GREEN`, `TLP:CLEAR`.

**Misconceptions for wrong options (never state as facts)**: "a firewall stops all attacks", "encrypted traffic cannot
be monitored at all", "port 443 traffic is always web browsing", "a private IP range is safe by itself", "the cloud
provider secures my data and permissions", "an allow in one policy beats a deny in another", "more alerts means better
security", "a rule with no false positives is a good rule", "the root certificate is sent by the server", "a VPN is
zero trust", "wipe the infected computer first, then investigate", "an IOC list is enough to stay safe", "DNSSEC
encrypts DNS".

## 6. Syllabus (ids are fixed once published; saved progress depends on them)

### Unit 1, Packets and protocols: `u1-packets-and-protocols.js` (`ns-u1`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-layers` | Layers and encapsulation | headers inside headers | link, internet, transport, application; each layer adds a header; an IPv4 header built with `struct.pack` and read back (version, IHL, TTL, protocol, addresses with `ipaddress.ip_address(b)`); ethics of capturing traffic (glossary: **encapsulation**) | predict the protocol number and addresses; fill the format string; write: parse a given header and print `src -> dst proto ttl` |
| `ns-tcp-udp` | TCP, UDP and ports | the transport header | TCP header with `"!HHIIBBHHH"`; ports; data offset; flags as a bit mask (`flags & 0x02`), naming the set flags in a fixed order; UDP header; well-known ports are a hint, not proof (glossary: **flags**) | predict the flag names for `0x12`; spot the wrong mask; write: `flag_names(b)` |
| `ns-tcp-states` | The handshake and connection states | the TCP state machine | a transition dict `{(state, event): next_state}` for client and server; the **handshake**; closing and TIME-WAIT; half-open connections and SYN floods, SYN cookies in words; detection: count SYNs without ACK per source | predict the final state after a list of events; order the handshake; write: count half-open connections per source from records |
| `ns-dns` | DNS on the wire | names, records and their risks | build and parse a DNS query: 12-byte header, flags bits, QNAME labels (length bytes then text, zero end), QTYPE; record types; the **resolver**; spoofing and cache poisoning in words; DNSSEC (integrity) vs DoT / DoH (privacy) | predict the decoded name; fill the label loop; write: `decode_name(data, offset)` returning the name and the next offset |
| `ns-http-wire` | HTTP as text on the wire | requests as bytes | split a raw request on `\r\n`; request line, headers (case-insensitive: lowercase them), body after the blank line; `Host`; why plain HTTP is readable by anyone on the path; request smuggling as two parsers disagreeing (words); HTTP/2 and HTTP/3 named | predict the parsed headers dict; spot the parser that breaks on `Host:` in another case; write: parse request line and headers |

### Unit 2, TLS and PKI: `u2-tls-and-pki.js` (`ns-u2`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-tls-handshake` | What TLS protects | the TLS 1.3 handshake | goals (confidentiality, integrity, server authentication); TLS 1.3 message order as an `order` item; versions allowed and deprecated; forward secrecy in words; a policy check over a list of servers (`{"name": ..., "versions": [...]}`) | order the handshake messages; mcq misconceptions; write: list servers that still allow TLS 1.0 or 1.1 |
| `ns-certificates` | Reading a certificate | certificates and names | a certificate as a dict (subject, SAN list, issuer, not_before, not_after as integer days, key usage); hostname matching against SAN with the one-label wildcard rule; validity check at `today` (an integer) | predict wildcard matches; fill the label comparison; write: `name_ok(cert, host)` |
| `ns-chains-trust` | Chains and trust stores | certificate path validation | a store of certificate dicts with `issuer` and a toy `sig` = HMAC by the issuer's toy key; build the chain from leaf to a root in the **trust store**; failures: unknown issuer, expired intermediate, missing intermediate; transcripts (when verifiable) of `openssl verify` (glossary: **certificate chain**, **trust store**) | predict the chain list; spot the check that accepts any issuer name; write: `verify_chain(leaf, store, roots, today)` with reasons |
| `ns-pki-operations` | Running PKI at work | certificate operations | an inventory of certificates; alert 30 days before expiry; ACME automation (norun card, commands only); private keys protected (permissions, never in repositories); mutual TLS for services; Certificate Transparency monitoring for your names; revocation in modest words | predict which certificates alert; fill the days-left expression; write: an expiry report sorted by days left |

### Unit 3, Segmentation and firewalls: `u3-segmentation-and-firewalls.js` (`ns-u3`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-segmentation` | Network segmentation | zones and subnets | zones (office, servers, guest, DMZ) as `ip_network`s; which zone an address is in; overlaps (`overlaps`, `subnet_of`); allowed zone-to-zone flows as a matrix; lateral movement and why flat networks are risky (glossary: **segmentation**) | predict zone lookups; spot an overlapping subnet; write: check a list of flows against the zone matrix |
| `ns-firewall-rules` | Firewall rules at scale | rule evaluation and hygiene | the course rule format with protocol and port ranges; first match, default deny; a **shadowed rule** detector (earlier rule with a superset network, same or wider ports and protocol); unused rules from hit counts; egress rules | predict the decision for packets; spot the `allow any` above a deny; write: `find_shadowed(rules)` |
| `ns-stateful` | Stateful filtering | connection tracking | a connection table keyed by the 5-tuple; inbound replies allowed only for tracked outbound connections; NEW, ESTABLISHED in a toy model; stateless vs stateful (and the cloud example in a norun card) (glossary: **stateful**) | predict which replies pass; fill the reversed tuple; write: a small stateful filter over a packet list |
| `ns-host-firewall` | Host firewalls on Linux | nftables and iptables | the same policy in the course model and as nftables / iptables commands (norun until verifiable; then verified transcripts listing the rules); default drop on input, allow established, allow SSH only from the admin subnet; how to avoid locking yourself out (words) | mcq: read a rule; order: the rules of a safe input chain (model); write: translate a model policy into ordered model rules and evaluate test packets |

### Unit 4, Logs and detection engineering: `u4-detection-engineering.js` (`ns-u4`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-log-parsing` | Parsing and normalising logs | one schema for many logs | regexes with named groups for the auth, web and firewall formats (and the real sshd line split over a list); **normalisation** into the course event dict; bad lines counted, not crashed on | predict the parsed dict; fill a named group; write: parse a mixed list into events and count by kind |
| `ns-sigma-rules` | Detection rules as data | Sigma-like rules | the course rule dict; an evaluator: match fields, group, count in a sliding window (from `sec-detection-rules`), alert once per group per window; real Sigma YAML in a norun card | predict alerts; spot a window in minutes; write: `run_rule(rule, events)` |
| `ns-tuning` | Tuning and measuring rules | false positives and coverage | label alerts against a ground-truth list; **true positive**, **false positive**, **precision**, **recall**; change the threshold and compare; exceptions with an owner and an expiry time instead of muting a rule; test rules with sample logs | predict precision for a given confusion count; fill the recall formula; write: score two thresholds and print the better by a stated rule |
| `ns-correlation` | Correlating events | patterns across events | password spraying (one source, many users) vs brute force (one user, many tries); failures followed by a success from the same source; impossible travel in words; ATT&CK ids from section 5 attached to alerts | predict which pattern fits; spot the grouping by user that misses spraying; write: detect sources with failures on at least 3 users within the window |

### Unit 5, Network intrusion detection: `u5-intrusion-detection.js` (`ns-u5`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-ids-signatures` | Signature-based detection | matching known patterns | a toy rule `{"proto", "dport", "contains": b"..."}` over packets with bytes payloads (harmless invented markers like `b"TEST-SIG-1"`); IDS vs IPS; encrypted traffic hides payloads, so metadata matters; Suricata, Snort and Zeek named | predict matches; fill the payload test; write: match rules to packets, print alerts |
| `ns-flows` | Flow records and baselines | traffic metadata | aggregate flow records: bytes per source, top talkers (ties broken by address), new destinations not seen in the baseline; a **baseline** with `mean` and `pstdev`, flag values above mean + 3 x stdev | predict top talkers; spot an unrounded value; write: flag sources over the baseline |
| `ns-beaconing-tunnels` | Beaconing and DNS tunnelling | anomaly heuristics | gaps between contacts and their spread (**beaconing**: small spread); Shannon entropy of DNS labels with `Counter` and `log2`, long labels, many unique subdomains; false positives (updates, CDNs) | predict the entropy (rounded); fill the gap computation; write: score domains and print the suspicious ones |
| `ns-scan-detection` | Spotting scans and sweeps | discovery activity | from firewall drops: one source touching many ports on one host (port scan, T1046) or one port on many hosts (sweep); thresholds and windows; allow-listing your own scanners with an expiry | predict which sources trigger; spot the counter that counts packets not distinct ports; write: classify sources as scan, sweep or none |

### Unit 6, Cloud security: `u6-cloud-security.js` (`ns-u6`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-shared-responsibility` | Shared responsibility | who secures what | a table as a dict for IaaS, PaaS, SaaS; classify tasks; what is always the customer's (identities, access, data, configuration); cloud names only in a norun card (glossary: **shared responsibility**) | mcq misconceptions; predict lookups; write: list the customer's tasks for a model |
| `ns-iam-evaluation` | How IAM decides | policy evaluation | the course policy format; `fnmatchcase` for actions and resources; conditions (`source_ip` in a network, `mfa`); **implicit deny**, **explicit deny** wins, then allow; guardrails as an intersection; "real evaluation has more steps" | predict decisions for 4 requests; spot the evaluator that returns on the first allow before checking denies; write: `decide(policies, request)` returning `(bool, reason)` |
| `ns-least-privilege-cloud` | Least privilege in the cloud | right-sizing access | compare granted actions with actions used in an access log (sets, printed sorted); propose a smaller policy; wildcards to replace; roles and short-lived credentials over long-lived keys; key age report | predict unused actions; fill the set difference; write: build the reduced `Action` list |
| `ns-storage-exposure` | Storage exposure | public data by mistake | audit bucket policies for `"Principal": "*"` with read actions, missing encryption flags, missing access logging; account-wide "block public access" style guardrail; T1530 named; detection: alert on policy changes | predict the audit; spot the policy with a wildcard principal; write: `audit(buckets)` with sorted findings |
| `ns-secrets-kms` | Secrets and keys | secrets management and envelope encryption | secret scanning of config text with regexes for invented key formats plus entropy (T1552.001); rotation ages; **envelope encryption** with a toy XOR labelled toy (data key encrypts data, key encryption key in a `KMS` dict wraps the data key, the key policy decides who may unwrap); real key services named | predict the found secrets; fill the unwrap step; write: rotate: re-wrap a data key under a new key version |

### Unit 7, Zero trust, incident response and threat intelligence: `u7-respond.js` (`ns-u7`)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-zero-trust` | Zero trust decisions | per-request access | a **policy decision point** function: identity, MFA, device managed and patched, resource sensitivity, context; the enforcement point calls it on every request; network location gives no trust; NIST SP 800-207 named | predict decisions; spot the rule that trusts the office network; write: `decide(request, policy)` with reasons |
| `ns-playbooks` | Incident playbooks | structured response | a playbook as data (trigger, severity rule, ordered steps, owner); severity from impact and scope; containment choices (disable account, isolate host, block address, rotate keys) and their side effects; NIST SP 800-61 Rev. 3 and the older lifecycle | order the steps; predict the severity; write: pick the playbook and print its first actions for an alert |
| `ns-evidence-timeline` | Evidence and timelines | building the story | normalise mixed timestamps (with offsets) to UTC with `datetime`; merge sources into one sorted timeline; **chain of custody** records; SHA-256 of evidence at collection and before analysis; **order of volatility** as an `order` item | predict the sorted timeline; spot the sort on local time strings; write: merge and print a UTC timeline |
| `ns-threat-intel` | Threat intelligence and ATT&CK | IOCs and TTPs | defang and refang; match an invented IOC list against events; the Pyramid of Pain; map detections to ATT&CK techniques and tactics (ids from section 5); TLP labels; STIX and TAXII named (glossary: **IOC**, **TTP**) | predict defanged text; fill the refang replace; write: match IOCs, print hits with technique ids |

### Unit 8, Capstone: an incident at the league: `u8-capstone.js` (`ns-u8`)
Three build lessons; they introduce nothing new; each combines earlier ideas in slices that each run alone. One story:
a password spraying run against the league's login, one successful login, then reads from a cloud bucket.
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `ns-capstone-1` | Capstone 1: detect | from raw logs to alerts | parse auth, web and firewall lines, normalise, run two rules (spraying, failures then success), score them against labels | spot per slice; write: the alert list |
| `ns-capstone-2` | Capstone 2: investigate and contain | timeline, IOCs, ATT&CK | build the UTC timeline, match IOCs, map to ATT&CK, choose containment (disable the account, block the source, rotate the key) with the playbook | order the response; write: the incident timeline with technique ids |
| `ns-capstone-3` | Capstone 3: harden and report | lessons learned | fix the IAM policy (least privilege, explicit deny for public reads), add a firewall rule and remove a shadowed one, a short post-incident report as data (what happened, impact, what worked, actions with owners); end with an encouraging teach card on what to learn next (the Web Application Security course, home labs on your own computers, legal practice platforms and capture-the-flag events in general terms, always with permission) with no claims about jobs, pay or certificates | write: print the report sorted by action priority |

## 7. Two writers: split and what must stay consistent

- **Writer A: units 1 to 4.** **Writer B: units 5 to 8.** Each writes only their own unit files.
- Writer A owns and defines first (B copies the exact text): the compact log, flow and event formats (section 2.2,
  already fixed here; A must not change them), the rule format, the event `kind` values (`auth`, `web`, `fw`), the
  league addresses, the terms of units 1 to 4 and the window rule semantics (an alert fires when the count in the
  window `[t - window + 1, t]` reaches the threshold, once per group per window; B's capstone reuses it).
- Writer B owns: the IAM policy format, the ATT&CK mapping dict, the playbook and incident report shapes, the IOC list
  format (`{"type": "ip", "value": "203.0.113.5"}`).
- Shared constants that both units need (for example the league zones) are copied as identical text at the top of each
  unit file; if one writer must change one, both files change in the same way.
- Cross-references point backwards only. Both use the see-stop-spot pattern, the ethics sentence, ATT&CK ids from
  section 5 only, and the same story world. Neither re-teaches a Foundations lesson.
- Each writer runs `node tools/verify-content.mjs --unit ns-uN` for their units only. Neither edits `content/index.js`,
  the course `index.js`, `js/`, `tools/`, or the other writer's files.

## 8. Course metadata proposal (for `content/index.js`; the lead adds it)

```js
{
  id: 'netsec',
  title: 'Network and Cloud Security',
  lang: 'python',
  glyph: 'NSec',
  accent: 'netsec',
  tagline: 'Packets, TLS, firewalls, detection, cloud IAM and incident response.',
  load: () => import('./netsec/index.js'),
}
```

Accent: deep teal `--lang-netsec: #0d9488` (darker than SQL's #2ee6b6 and distinct from Linux green); day
`--accent-text: #0f766e`, night `--accent-text: #99f6e4`, `--accent-ink: #0b0e1a`. Check contrast in both themes. A logo
`assets/img/langs/netsec.svg` is needed (a shield over three connected nodes). `about` for `content/netsec/index.js`:
"Network and Cloud Security is for people who protect networks and cloud systems, or want to. You read packets byte by
byte, check certificate chains, design segments and clean up firewall rules, parse logs and write and tune detection
rules, spot scans and beaconing, decide cloud access like IAM does, guard secrets and keys, and handle an incident from
the first alert to the final report, all in small Python programs. Finish the Cybersecurity Foundations course and
the Linux course first, or bring work experience."

## 9. Quality checklist before you report

1. `node tools/verify-content.mjs --unit ns-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every printed value is deterministic and identical on Python 3.12.1 (Pyodide) and 3.15; floats rounded; only the
   allowed modules; no `ipaddress` `is_*` properties.
3. No network code; every attack is data to detect, with its control and detection rule; ethics sentence present; no
   real IOCs, companies or groups.
4. Every fact matches section 5 (ATT&CK ids checked on the source, RFC numbers, header layouts); no transcript output
   from memory.
5. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; pools use new stories.
6. Style: no contractions, no em dashes, children-safe wording. Do not edit files outside your units. Do not change
   ids. Do not run git. Do not run the whole-repo verifier.

## Coordinator decisions (binding for writers)

- `import sqlite3` now works for learners (Pyodide's sqlite3 package, SQLite 3.39.0, loaded on demand like the data
  libraries). Use the real in-memory database for injection lessons. Python items that import sqlite3 are verified in
  Pyodide itself (docs/VERIFY_TOOLS.md), so outputs match what learners see.
- OWASP Top 10: the **2025 edition is the primary list** (this course is written in December 2026), with the 2021
  numbering mapped alongside where it helps (many job ads and tools still cite 2021). Before writing any OWASP number or
  category name, check it on owasp.org (WebFetch) and cite the edition in the lesson. Teach by vulnerability topic; the
  list is a map, not the syllabus. Same rule for the OWASP API Security Top 10 (2023), ASVS, CVSS (name the version you
  teach; mention CVSS 4.0 exists if you teach 3.1), MITRE ATT&CK ids, NIST SP 800-61 and 800-207 and CA/B Forum
  certificate lifetimes: verify each against its source before writing it, and keep such facts few and stable.
- Brand and product names (cloud providers, Burp, ZAP, Suricata, Zeek, Splunk and similar) are allowed in norun
  "Real tools" cards and in teach text, never in runnable code or story characters.
- 33 lessons is fine. Snippet length: up to 16 lines in teach, worked and write items, 14 in predict, fill and spot.
- The coordinator registers the course (content/index.js, index.js, accent and logo) before writing starts.
- Verified shell transcripts (openssl, nft/iptables, dig, curl to a local container) only in the environment documented
  in docs/VERIFY_TOOLS.md; until an environment exists there, commands appear only as norun cards with no output.
