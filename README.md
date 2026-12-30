# Movie Store Showcase

Web application for generating reproducible fake movie data by region and seed.

## Stack

- ASP.NET Core (.NET 11)
- Bogus and JSON locale dictionaries in `Resources/Locales/`
- Bootstrap 5 and Vanilla JavaScript

## Local Run

```bash
dotnet run
```

## Configuration

- `PORT` (optional): overrides the HTTP listening port.
- Add extra `<locale>.json` files in `Resources/Locales/` to support more regions.
