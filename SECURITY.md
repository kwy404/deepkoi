# Security policy

## Supported versions

Only the latest published version receives fixes.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub private vulnerability reporting
on https://github.com/kwy404/deepkoi/security/advisories/new and include a
small reproduction.

You can expect a first answer within a week. deepkoi never evaluates code,
never mutates its inputs and has no dependencies, so the most likely problems
are unbounded work on hostile input (for example very large Sets of objects)
or a crash; reports about those are welcome.
