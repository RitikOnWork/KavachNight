# KavachNight Backend

This folder is reserved for the AWS backend implementation.

Planned structure:

```text
backend/
  src/
    handlers/       API Gateway and event handlers
    services/       Domain and policy services
    models/         Typed domain models
    shared/         Shared utilities and constants
  infrastructure/   SAM/CDK/Terraform definitions
  tests/            Unit and integration tests
```

The frontend contract is documented in `../docs/API_CONTRACT.md`.
