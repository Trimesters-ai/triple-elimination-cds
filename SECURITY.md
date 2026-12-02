# Security and clinical-safety reporting

## Active reporting path

Report security vulnerabilities and clinical-logic bugs through **GitHub Security Advisories / Private Vulnerability Reporting**, or by contacting the repository maintainers via GitHub.

Use that private channel for:

- A weakness that could expose data, impersonate a user, or change what the app serves
- A defect in dosing math, pathway transitions, citations, or the FHIR export that could mislead a clinician

Do not open a public issue, pull request, or discussion for an unfixed vulnerability or for a clinical-logic bug. Do not include patient information, session exports, screenshots of a real chart, or other personal data in any report.

`conduct@trimesters.ai` is a reserved address only. It is not an active reporting path until mail delivery is confirmed. Send security and clinical-safety reports through GitHub.

Harassment and other conduct reports use the same private GitHub path. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## What this software stores

This application does not transmit protected health information or other personal data to a backend, and it does not store that information on a server.

The server renders the application. It does not create accounts and it does not receive a clinical session. Pathway selection, infant weight, and citations stay in the browser: IndexedDB, with a localStorage backup only if IndexedDB is unavailable. Display preferences stay in localStorage. The running app does not set HTTP cookies. **Wipe Local Vault** deletes the local session and clears display preferences saved in that browser.

The **Export FHIR** download is built in the browser and is not uploaded. The patient resource is an anonymous session identifier.

There is no analytics tracker and no required cloud API key.

## Supported versions

Security reports should refer to the current `main` branch of `trimesters-triple-elimination-cds`.
