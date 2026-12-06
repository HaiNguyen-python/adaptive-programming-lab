# Credits

## Language and tool logos (`assets/img/langs/`)

The logos of Python, JavaScript, TypeScript, React, Java, C, Go, Rust, Kotlin, C#, Swift, HTML5, CSS3 and Git come from
**Devicon** (https://devicon.dev, by konpa and contributors), version 2.16.0, which is released under the MIT licence
(copyright (c) 2015 konpa). The files are self-hosted: the app loads nothing from a CDN for them.

The marks themselves are **trademarks or logos of their respective owners** (for example the Python Software Foundation,
Oracle, Apple, Microsoft, Meta, JetBrains, the Rust Foundation, the Go project and the Git project). They are shown only
to identify the language a course teaches. This app is not affiliated with, sponsored or endorsed by any of them. If an
owner asks for a logo to be changed or removed, replace the file in `assets/img/langs/` (the file name is the course id).

`web.svg` combines the HTML5 and CSS3 logos from the same set.

The icons for **SQL, AI Foundations, Full-Stack Web, Data Structures and Algorithms and Linux Command Line** (`sql.svg`,
`ai.svg`, `fullstack.svg`, `dsa.svg`, `linux.svg`) are original drawings made for this app. They are not copies of any other
mark (the Linux icon is a terminal window, not the Tux penguin). Linux is a registered trademark of Linus Torvalds; the name
only identifies what the course teaches.

## How the logos are used

`css/logos.css` shows a logo on every course badge that carries `data-logo="<course id>"` (course picker, learning
paths, Learn page, Me page, welcome screen, playground tabs). The images sit on a light tile so they stay visible in the dark
theme. To add a course, add `assets/img/langs/<id>.svg` and one line in `css/logos.css`.

## QR codes on certificates (`js/lib/qrcode.js`)

The QR code on a certificate is drawn with **qrcode-generator** 1.4.4 by Kazuhiko Arase (https://github.com/kazuhikoarase/qrcode-generator),
released under the MIT licence (copyright (c) 2009 Kazuhiko Arase). The file is self-hosted and unchanged except for its
module wrapper. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
