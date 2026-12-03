NEARBY access test
==================

An independent, minimal public static page for checking access from a phone without VPN.
Only HTML, CSS, JavaScript and a static JSON test file are hosted in this repository.
Version 2 also tests an isolated Supabase Edge Function with a nonce and server-generated response,
and downloads, validates and displays one CC BY-SA photograph from a separate Supabase Storage test bucket.
There is no production data, account sign-in, analytics or dependency on Render.
Successful connectivity is not proof of compatibility or capacity for the full Python/FastAPI application.
The page does not determine whether VPN is enabled; that setting is checked by the visitor.
