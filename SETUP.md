# RetailPOS — Complete Setup Guide

## What You're Getting

A full production-ready POS system with:
- Firebase Firestore (real-time database)
- Firebase Authentication (multi-user login)
- Firebase Storage (product images)
- Barcode scanning (keyboard wedge + camera via QuaggaJS)
- Thermal receipt printing
- PDF export (daily/monthly reports via jsPDF)
- Low-stock email alerts (via EmailJS)
- Role-based access: Admin / Manager / Cashier

---

## Project Structure

```
retailpos/
├── index.html               ← Login page
├── css/
│   └── main.css             ← All styles
├── js/
│   ├── firebase-config.js   ← 🔴 YOU MUST EDIT THIS
│   ├── auth.js              ← Auth & user management
│   ├── products.js          ← Inventory CRUD
│   ├── sales.js             ← Sales & transactions
│   ├── customers.js         ← Customer CRUD
│   ├── reports.js           ← PDF & receipt printing
│   ├── utils.js             ← Barcode scanner, alerts, helpers
│   └── layout.js            ← Sidebar & auth guard
└── pages/
    ├── pos.html             ← Point of Sale
    ├── inventory.html       ← Inventory management
    ├── reports.html         ← Sales reports & PDF export
    ├── customers.html       ← Customer records
    └── settings.html        ← Store config & user management
```

---

## Step 1 — Create a Firebase Project

1. Go to https://console.firebase.google.com
2. Click **Add project** → give it a name (e.g. `retailpos-mystore`)
3. Disable Google Analytics if you don't need it → **Create project**

---

## Step 2 — Enable Firebase Services

### Firestore Database
1. In Firebase Console → **Build → Firestore Database**
2. Click **Create database**
3. Choose **Start in production mode**
4. Select your region (e.g. `asia-south1` for Pakistan)
5. Click **Done**

### Authentication
1. Go to **Build → Authentication**
2. Click **Get started**
3. Under **Sign-in method**, enable **Email/Password**
4. Click **Save**

### Storage
1. Go to **Build → Storage**
2. Click **Get started**
3. Accept the default rules → **Done**

---

## Step 3 — Get Your Firebase Config

1. In Firebase Console → **Project Settings** (gear icon)
2. Scroll down to **Your apps**
3. Click **Add app → Web (</>)**
4. Register your app (e.g. `RetailPOS Web`)
5. Copy the `firebaseConfig` object

---

## Step 4 — Edit firebase-config.js

Open `js/firebase-config.js` and replace the placeholder values:

```javascript
const firebaseConfig = {
  apiKey:            "AIzaSy...",           // ← Your key
  authDomain:        "mystore.firebaseapp.com",
  projectId:         "mystore",
  storageBucket:     "mystore.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123456789:web:abc123"
};
```

---

## Step 5 — Set Firestore Security Rules

In Firebase Console → **Firestore → Rules**, paste the following:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper: is authenticated
    function isAuth() {
      return request.auth != null;
    }

    // Helper: get caller's role
    function userRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }

    function isAdmin()   { return isAuth() && userRole() == 'admin'; }
    function isManager() { return isAuth() && (userRole() == 'admin' || userRole() == 'manager'); }
    function isCashier() { return isAuth(); }

    // USERS — only admins can write; authenticated users can read their own
    match /users/{userId} {
      allow read:   if isAuth() && (request.auth.uid == userId || isAdmin());
      allow write:  if isAdmin();
      allow create: if isAdmin();
    }

    // PRODUCTS — cashiers can read; managers/admins can write
    match /products/{productId} {
      allow read:   if isCashier();
      allow create: if isManager();
      allow update: if isCashier(); // stock decrements on sale
      allow delete: if isManager();
    }

    // SALES — cashiers can create; managers/admins can read all
    match /sales/{saleId} {
      allow read:   if isManager();
      allow create: if isCashier();
      allow update: if false; // sales are immutable
      allow delete: if isAdmin();
    }

    // CUSTOMERS — cashiers can read/create; managers can update
    match /customers/{customerId} {
      allow read:   if isCashier();
      allow create: if isCashier();
      allow update: if isCashier(); // spend totals updated on sale
      allow delete: if isManager();
    }

    // SETTINGS — managers/admins can read; only admins can write
    match /settings/{doc} {
      allow read:  if isManager();
      allow write: if isAdmin();
    }
  }
}
```

---

## Step 6 — Set Firebase Storage Rules

In Firebase Console → **Storage → Rules**, paste:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /products/{allPaths=**} {
      allow read:  if request.auth != null;
      allow write: if request.auth != null;
    }
  }
}
```

---

## Step 7 — Create Your First Admin User

1. Go to Firebase Console → **Authentication → Users**
2. Click **Add user**
3. Enter email: `admin@yourstore.com` and a strong password
4. Copy the **UID** shown in the Users table
5. Go to **Firestore → users** collection
6. Click **Add document** → use the UID as the Document ID
7. Add these fields:
   ```
   name:   "Store Admin"     (string)
   email:  "admin@yourstore.com"  (string)
   role:   "admin"           (string)
   active: true              (boolean)
   ```

After this, you can log in and create all other users from the **Settings → User Management** page.

---

## Step 8 — Open the App

Just open `index.html` in your browser (Chrome or Edge recommended).

> **Note:** Because the app uses Firebase (HTTPS APIs), you may need to serve it from a local server rather than opening the HTML file directly. Use any of:

```bash
# Option A — Python (built-in)
cd retailpos
python -m http.server 3000
# Open http://localhost:3000

# Option B — Node.js (if installed)
npx serve .
# Follow the URL shown

# Option C — VS Code Live Server extension
# Right-click index.html → Open with Live Server
```

---

## Step 9 — Optional: Email Alerts (EmailJS)

For low-stock email alerts without a server:

1. Sign up at https://www.emailjs.com (free: 200 emails/month)
2. Create a **Service** (connect your Gmail)
3. Create a **Template** with these variables:
   ```
   To: {{to_email}}
   Subject: ⚠️ Low Stock Alert — {{item_count}} items need restocking
   Body:
   Hi {{to_name}},

   The following items are running low at your store:

   {{item_list}}

   Please restock as soon as possible.

   Date: {{date}}
   — RetailPOS System
   ```
4. Copy your **Service ID**, **Template ID**, and **Public Key**
5. In RetailPOS → **Settings → Alerts** → paste those values → Save

---

## Role Permissions Summary

| Feature              | Cashier | Manager | Admin |
|----------------------|---------|---------|-------|
| Point of Sale        | ✅      | ✅      | ✅    |
| Inventory (read)     | ✅      | ✅      | ✅    |
| Inventory (add/edit) | ❌      | ✅      | ✅    |
| Reports              | ❌      | ✅      | ✅    |
| Customers            | ✅      | ✅      | ✅    |
| Settings             | ❌      | Partial | ✅    |
| User Management      | ❌      | ❌      | ✅    |
| Apply Discounts      | ❌      | ✅      | ✅    |

---

## Firestore Collection Structure

```
firestore/
├── users/          {name, email, role, active, createdAt}
├── products/       {name, cat, price, stock, sku, barcode, img, threshold, desc}
├── sales/          {orderRef, items[], subtotal, tax, discount, total, paymentMethod, cashierId, customerId, createdAt}
├── customers/      {name, phone, email, city, totalSpent, totalOrders, lastVisit}
└── settings/
    ├── store       {name, ntn, phone, email, address, gst, ...}
    └── counters    {orderCount}
```

---

## Troubleshooting

**"Permission denied" on Firestore**
→ Make sure the Firestore Security Rules are saved (Step 5) and your user document exists in the `users` collection with a `role` field.

**Login works but page is blank / redirects back**
→ The user's Firestore profile is missing. Create it manually in Firestore as described in Step 7.

**Camera barcode scanner not working**
→ Camera requires HTTPS or localhost. Serve via `python -m http.server` not file://.

**Images not uploading**
→ Check Firebase Storage rules (Step 6) and that Storage is enabled in your project.

**PDF export has missing fonts**
→ jsPDF is loaded from CDN — make sure you have internet access when running the app.

---

## That's It!

Your RetailPOS is fully production-ready. All data syncs in real-time across multiple devices, images are stored in Firebase Storage, and sales are atomic transactions that update both the sale record and stock simultaneously.
