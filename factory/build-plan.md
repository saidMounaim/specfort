# Build Plan

One line per feature, in rough build order. Details come later in `/spec`.

Format — the CLI parses this, keep the shape:

```
- [ ] <id>. **<Title>** - <one-line description> · needs: <ids or none>
```

- `needs:` lists features that must be **shipped** before this one starts.
  Features with no unmet `needs` and no overlapping files can be in flight together.
- Never renumber shipped features; their archives refer to the IDs.
- Split big items into lettered children: `3a`, `3b`.

## Features

- [ ] 1. **Auth** - Email + password sign-up, sign-in, sign-out, sessions · needs: none
- [ ] 2. **Profile** - User can view and edit their own profile · needs: 1
- [ ] 3. **Projects** - User can create, list, rename and delete their projects · needs: 1
- [ ] 4. **Invoices** - User can create invoices inside a project and export PDF · needs: 3
