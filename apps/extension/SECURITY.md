# Security Policy

## Reporting a Vulnerability

Please report security issues privately through the repository owner before public disclosure.

## Notes

- Git commands are executed with argument arrays through `child_process.spawn`; commands are not assembled into shell strings.
- Excluded paths are passed as Git pathspec arguments after `--`.
- Webview scripts are loaded with a nonce and a restrictive Content Security Policy.
