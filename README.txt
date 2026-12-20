K TRUST MART - SECURE STORE SERVER (Version 2)

=== SABSE ZAROORI: UPDATE KARNE PAR LOGIN KYUN GAYAB HO JATA THA ===
Pehle admin account aur products app ke folder ke andar "data" mein rakhe jate the. Jab naya zip naye folder mein
extract kiya jata to data peeche reh jata aur admin "not set up" ho jata. AB AISA NAHI HOGA:
aap ka data app folder ke BAHAR, yahan rehta hai:
     Windows : C:\Users\AAPKA-NAAM\K-Trust-Mart-Data
     Mac/Linux: /home/AAPKA-NAAM/K-Trust-Mart-Data
Update ka tareeqa: sirf naya zip extract karein aur "node server.js" chalayein. Data folder ko haath mat lagayein.
(Agar purane version ka "data" folder app folder mein hai to wahi khud istemal ho jata hai.)
Server start hote hi window mein likha aata hai: data folder kaunsa hai aur "Owner account: ready".

=== ADMIN LOGIN (SAB SE AASAN) ===
1. Store chalayein:  node server.js     (double-click index.html se NA kholein, warna login sirf us browser mein rehta hai)
2. Browser mein kholein:  http://localhost:3000/admin   (ya store ke neeche chhota "Admin" link)
3. PEHLI BAAR: apni email + password likhein (10+ characters, letters aur numbers). Is computer par koi code nahi maanga jata.
   (Internet par live store par setup code server window/log mein likha aata hai, ya .env mein SETUP_CODE=ABC12345 likh dein.)
4. Us ke baad HAMESHA wahi email aur password chalega. Update par bhi (data folder app ke bahar hai).
   Login ho jane ke baad server dobara chalane par bhi aap logged in rehte hain.

=== PASSWORD BHOOL JAYEIN (EMAIL SE CODE) ===
"Forgot password?" -> owner email -> email mein 6 digit code -> code + naya password -> seedha login ho jata hai.
Iske liye Gmail ka "App password" chahiye (ek baar):
   Google Account > Security > 2-Step Verification on karein > App passwords > 16 letters copy karein.
   Phir Admin > Settings > "Email for password-reset codes" mein email + 16 letters likh kar Save, aur "Send a test email" dabayein.
   (Pehli baar account banate waqt bhi "Gmail App password" ka box hai.)
Agar email set nahi hai ya login nahi ho raha:
   A) Data folder mein .env file banayein:    ADMIN_EMAIL=aapki@email.com    ADMIN_PASSWORD=AapkaPassword123
      Server dobara chalayein: "Owner login UPDATED from .env" likha aayega. Login hone ke baad ADMIN_PASSWORD wali line hata dein.
   B) ya terminal mein:   node server.js reset-password
Data folder kaunsa hai: server start hote hi window mein "Your data folder" likha hota hai.

=== DEAL (2 DIN KI, WAQT KE SAATH KHATAM) ===
Admin > Deals: product chunein, deal price likhein, kitne din/ghante chalani hai likhein, chahein to deal ki photo lagayein, "Start deal".
Front page aur Deals page par countdown chalta hai. Waqt khatam hote hi deal apne aap gayab ho jati hai aur asli price wapis aa jata hai
(server par bhi price check hota hai, to purani deal price par order nahi ho sakta).

=== POORA STORE EDIT KARNA ===
Admin > Edit Website: colour theme (ready themes ya apne colours + logo), har page ki header photo/title (Shop, Deals, Blog, Contact...),
home page ke headings, banners, promo boxes, trust strip, About, Contact, Blog posts. Settings: store name, WhatsApp, delivery, payment, social links.

=== PEHLI BAAR SETUP (browser mein, bahut aasan) ===
1. Node.js install karein: nodejs.org se "LTS" (version 18 ya zyada).
2. Is folder mein terminal/command prompt kholein aur chalayein:   node server.js
3. Window mein "SETUP CODE" likha aayega (jaise 4F9A12BC07). Isay copy karein.
4. Browser mein kholein:  http://localhost:3000/admin
   "Create the owner account" wala form aayega: Setup code, apni email, password (10+ characters, letters aur numbers).
5. Bas. Ye code sirf ek baar chalta hai, phir band ho jata hai, aur sirf wahi shakhs janta hai jo server window dekh sakta hai.
   (Chahein to terminal se bhi bana sakte hain:   node server.js setup)

=== ROZ KA LOGIN ===
http://localhost:3000/admin  ->  owner email + password. Customers ko "Admin" button nazar nahi aata.
Galat password ya koi masla ho to screen par wajah likhi aati hai (jaise "Wrong email/name or password",
"Too many attempts", ya "No owner account exists yet").

=== PASSWORD BHOOL JAYEIN ===
A) Email se (behtareen): "Forgot password?" -> owner email -> email mein 6 digit code -> code + naya password.
   Iske liye step 'EMAIL SET KARNA' zaroori hai.
B) Email set na ho to server wale computer par chalayein (sirf wahi kar sakta hai jis ke paas server hai):
        node server.js reset-password
   Naya password likhein (screen par nazar nahi aata). Phir store band kar ke dobara chalayein.

=== EMAIL SET KARNA (password-reset code ke liye) ===
1. Data folder (K-Trust-Mart-Data) ke andar ek file banayein jis ka naam ho ".env" (update par bhi bachi rahegi).
   ".env.example" mein example likha hai, usay copy kar ke bhar dein.
2. Gmail ke liye "App password" banana hota hai: Google Account > Security > 2-Step Verification (pehle on karein)
   > App passwords. Wo 16 letters SMTP_PASS mein likhein.
3. ".env" kisi ko na dein.

=== INTERNET PAR LIVE KARNA ===
 - Aisi hosting chahiye jo Node.js chalaye aur jis ka disk/data folder mehfooz rahe (VPS ya Node hosting).
 - Domain jorein (.com) aur HTTPS lazmi lagayein.
 - ".env" mein:  SITE_URL=https://aap-ka-domain.com   aur   TRUST_PROXY=1  (sirf tab jab HTTPS wali proxy/hosting ke peeche hon).
   Agar aap http://localhost par ya bina HTTPS ke chala rahe hain to TRUST_PROXY mat likhein.
 - Hosting par DATA_DIR=/mehfooz/disk/ka/raasta bhi likh sakte hain taake data kabhi na khoye.
 - Google Search Console mein  https://aap-ka-domain.com/sitemap.xml  jama karein.

=== BACKUP ===
Data folder ki copy mehfooz rakhein (db.json = products/orders, admin.json = admin login, uploads = photos, secret.key).
Admin > Settings mein "Download backup" bhi hai.

=== ADMIN SECURITY ===
 - Sirf owner email + password. Koi public reset link nahi: reset sirf owner ki email par code se, ya server window se.
 - 5 ghalat koshishon par 15 minute lock. Reset code 10 minute ka, ek baar ka.
 - Passwords hashed (scrypt). Har admin kaam server par check hota hai.
 - Customer apni order ki price/total badal nahi sakta (server dobara check karta hai).
 - Staff (10 tak): alag naam/password aur sirf chuni hui permissions.

=== ABHI KYA NAHI HAI ===
 - Khud-ba-khud online paisa katna (JazzCash/Easypaisa merchant account chahiye).
 - Har product ka alag SEO page (/product/naam).
 - Customer login/register.
