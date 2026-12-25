# Add an admin Sign out screen with all the admin tabs

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The admin bar's Sign out tab opens `/api/admin/sign-out`, which keeps all the admin tabs. Its main button signs out of the admin; a separate button signs this browser out of the guest website. The guest `/sign-out` page from the earlier change is removed, because the admin has its own.
