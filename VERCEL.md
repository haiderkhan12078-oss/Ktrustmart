# KTrustmart on Vercel

## Current non-commercial demo

The checked-in `vercel.json` builds only the static React preview. Admin, authentication, order submission, payments and database access are intentionally absent from this build. The gallery, filters, favourites, gift finder and demo bag run in the browser. Updates to Django or Neon do not publish inventory into this demo.

## Future full store

After obtaining a commercial plan and confirming the owner, catalogue, delivery, payments, and email settings, test the full stack on a separate branch with `vercel.store.json` copied to `vercel.json`. Keep the demo on main until the preview is approved. The following steps apply to that Django configuration.

Use the existing **ktrustmart** project to keep its domains. The release ZIP contains source files. Extract it before using Git or the CLI. Keep the folder containing `manage.py` as the project root. Do not mix this release with the old Node entry point or its build configuration.

## Prepare a preview

1. Preserve the current Git revision, deployment and a backup of the previous store's product, order, customer and photo data. Keep the live domain on the old deployment during testing. Confirm a Vercel plan suitable for commercial use before selling.
2. Use a separate branch or clean source directory. The preset in `vercel.json` is **Django**. Remove conflicting Node build, install or output overrides for this build. Vercel installs Python requirements and runs `python build_store.py` to build React using the lockfile. Django collects the frontend and admin assets under `/static/`. The WSGI application serves the homepage, API and owner admin from one origin. Builds never run migrations or create users.
3. Connect a managed PostgreSQL database through Vercel Marketplace with owner approval. Use separate Preview and Production databases or branches. Use the pooled `DATABASE_URL` for app requests. The app also accepts `POSTGRES_URL`. Keep these private. PostgreSQL stores the catalogue, uploads, sessions, customers, carts and orders. Allow for image storage in database capacity and backups.
4. Configure each environment from `.env.example` using Vercel project settings. Set a different private random `DJANGO_SECRET_KEY` of at least 50 characters for each environment, `DJANGO_DEBUG=0`, and `STORE_OWNER_EMAIL=khuzaimtrust@gmail.com`. Keep Vercel system variables enabled. Set allowed hosts and trusted HTTPS origins for the target domains. Standard Vercel deployment hostnames are included automatically. Configure SMTP and the verified sender for passcodes. Never commit real values or expose them through Vite.
5. For each database, run the following from a trusted private terminal in the extracted folder using that environment's variables. Check the target first. Use a direct database URL for the migration session if provided. Never run the Windows demo launcher against a hosted database.

```sh
python -m pip install -r requirements.txt
python manage.py migrate --noinput
python manage.py seed_store
python manage.py createsuperuser --username khuzaimtrust@gmail.com --email khuzaimtrust@gmail.com
```

Create the owner only once per new database. Enter the password privately at the prompt. No local passwords, customer records or demo catalogue photos ship with the release. Do not use `--preview` in production.

## Verify before switching the domain

Apply migration 0006 before routing traffic to this revision. It creates the shared request counters. Confirm the deployment sees the expected client address, especially if using a separate proxy.

Admin sessions expire after 30 minutes without admin requests. Each network address gets 10 admin login submissions and 30 shop login submissions per ten minutes. Email code requests also have an hourly allowance of six submissions per email. Successful submissions count. Customers sharing an address share the network allowance. A temporary limit response includes a retry delay.

- Deploy a Preview first. Verify `/`, `/api/store/`, static images, `/admin/` and `/admin/store-report/`. Confirm the owner email can log in and customer accounts cannot enter Admin.
- Test a product upload, reload it after another preview deployment, and verify the saved stock, photo, theme, offer expiry and checkout price. Test registration and reset codes in a real inbox. Sign out, sign back in and check saved bags and previous orders.
- Reconcile the old product, customer and order data with the new schema before any import. Use real stock, prices, photo rights and delivery rates. Confirm payment details in the store profile. Advance payment is a manual reference check. No automatic charge or refund is made.
- Rehearse checkout, cancellation and delivery on Preview. Repeat database setup for Production with its own settings and owner password. Do not promote a deployment pointing to a preview database. Release with production settings only after sign-off. Check both domain names, admin access and image delivery. Keep the previous deployment and database backup available for rollback.

See [Django on Vercel](https://vercel.com/docs/frameworks/full-stack/django), [Postgres integrations](https://vercel.com/docs/postgres) and [Vercel terms](https://vercel.com/legal/terms).
