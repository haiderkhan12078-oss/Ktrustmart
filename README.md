# KTrustmart.shop

React storefront + Django API + database, with Django Admin for the owner.

## Non-commercial deployment

Vercel runs Django and serves the React build. PostgreSQL stores the catalogue, customer accounts and saved bags. Open the profile icon and select **Admin panel** to manage the store with the owner account. On Vercel, checkout is closed by default. The server rejects orders and withholds payment instructions. Products with a `DEMO-` SKU are for testing only.

For deployment and future commercial release checks, see [VERCEL.md](VERCEL.md). The optional `npm --prefix frontend run build:demo` command creates an offline-style static showcase without the backend.

## Run on Windows from the full local folder

1. Install Python 3.11+ and Node.js 20+.
2. Double-click `Run-KTrustmart.bat`.
3. On first launch, the script installs dependencies, creates the local SQLite database and asks you to create the owner login. The launcher supplies the owner email. Enter a private password twice. Existing accounts keep their current password.
4. The storefront opens at `http://127.0.0.1:5173`. Manage products, categories, deals, orders and store settings at `http://127.0.0.1:5173/admin/`.

The first setup downloads Django and React/Vite packages from their package registries. Keep both minimized KTrustmart windows running while you use the site. Close those windows to stop the local servers.

## Customer accounts and passcodes

New customers verify their email with a 6-digit passcode. Forgot-password sends a separate reset passcode; both expire after 10 minutes and allow at most five guesses. To deliver mail locally, copy `.env.local.example` to `.env` and replace `EMAIL_HOST_PASSWORD` with a Google App Password. Do not share that password. Without SMTP details, local development uses Django's console email backend and prints passcodes in the Django server window.

## Owner administration

Open **Sales & customers → Payment methods** to add a named checkout option. Choose pay on delivery or manual advance payment. Add only public receiving details and instructions. Choose whether a transfer needs a transaction ID, set its display order and enable **Show at checkout**. If every method is off, checkout pauses. A disabled or renamed method does not alter existing order records. Advance payments require manual verification by the owner. Automatic payment collection requires a separate gateway integration.

Apply database updates with `python manage.py migrate` before starting a new release. The Windows launcher does this automatically. Admin sessions expire after 30 minutes without admin activity.

Only the active Django superuser whose email matches `STORE_OWNER_EMAIL` can open `/admin/` or `/admin/store-report/`. The owner dashboard records page views, account signups, logins, add-to-cart actions, orders and delivered sales. Customer bags sync to their account after sign-in. Store Profile in Admin controls the announcement, hero copy/photo, theme colors, contact links and delivery/payment details.

Select in-stock products in **Products & stock** and use **Create a 48-hour deal** for a 10% discount on the current price. Products with overlapping active deals are skipped. Enter a different amount or schedule under **Timed deals**. Use **Trending** to select up to six homepage picks. The homepage also has fallback picks when fewer are selected.

Use **Brand, theme & delivery** for the logo, contact links, delivery rates, theme colours, section visibility and heading text. Use **Homepage content** to order and edit individual blocks. Product and category photos can be uploaded directly. Uploads are kept in the database.

In **Orders & payments**, check advance references manually before marking an order paid. Sales include delivery charges and are counted when marked delivered, independently of payment status. Cancellation removes a sale from these totals and returns stock once. The sales dashboard separates individual account counts from repeat actions. Activity recorded before account tracking was enabled cannot be attributed retroactively.

## Store setup

The Windows launcher installs 50 preview items across six categories once per local setup. The preview flag is based on the reserved `DEMO-` SKU prefix. Preview prices and quantities are examples. These products can be saved and added to a bag but are blocked from orders in both the UI and Django. Use Admin to add real products with your own photos, stock, prices and separate SKUs. Use the hide-preview bulk action to remove samples from the storefront. The local preview command is `python manage.py seed_store --preview`. For a new production database use `python manage.py seed_store` without that flag.

The heart button saves IDs on the current browser, separate from the signed-in shopping bag. Home page “New arrivals” uses the New arrivals section. Assign products to Best sellers to show that shortcut.

Preview image sources in `frontend/src/catalog` are [DummyJSON](https://dummyjson.com/products) product numbers 11–15 and 43–77, [IKEA cleaning accessories](https://www.ikea.com/us/en/cat/cleaning-accessories-20609/) (80–84, 89) and [IKEA bathroom accessories](https://www.ikea.com/us/en/cat/soap-dispensers-soap-dishes-10656/) (85–88). These are external examples, not photos of the owner's stock. The local editorial images use the existing Unsplash photo IDs in their filenames. DM Sans and Playfair Display are bundled from Fontsource.

The database starts with the Home Essentials categories and store profile. Add the real product names, prices, stock and photo URLs in Django Admin before taking orders. Advance payment account instructions can be added to Store Profile. Cash on Delivery and advance payment are available at checkout. No card or wallet is charged automatically.

## Deployment

See [VERCEL.md](VERCEL.md) for the single-project build and database setup. Run `python manage.py test store` using local development settings for isolated regression tests.

## Project structure

- `frontend/`: React + Vite customer storefront
- `store/`: Django models, API and owner admin
- `config/`: Django project and database configuration
