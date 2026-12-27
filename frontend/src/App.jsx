import example from "./showcase.json";
import Trending from "./Trending";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Facebook,
  House,
  LayoutGrid,
  ArrowRight,
  BadgeCheck,
  Bath,
  BedDouble,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  CookingPot,
  CreditCard,
  Heart,
  Instagram,
  Lamp,
  Mail,
  Menu,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBag,
  SprayCan,
  UserRound,
  X,
  Boxes,
  Minus,
  Plus,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import {
  Carousel,
  Details,
  ProductCard,
  Photo,
  money,
  imageFor,
  usePanel,
} from "./Shopping";
const showcase = import.meta.env.MODE === "demo";
const cartKey = showcase ? "kt-demo-cart" : "kt-cart";
const savedKey = showcase ? "kt-demo-saved" : "kt-saved";
function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
function saveList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {}
}
const initialCart = () =>
  readList(cartKey).filter(
    (i) =>
      Number.isInteger(i?.id) && Number.isInteger(i.quantity) && i.quantity > 0,
  );
function cookie(name) {
  if (name === "csrftoken" && document.documentElement.dataset.csrfCookie) {
    name = document.documentElement.dataset.csrfCookie;
  }
  return (
    document.cookie
      .split("; ")
      .find((x) => x.startsWith(name + "="))
      ?.split("=")
      .slice(1)
      .join("=") || ""
  );
}
async function api(url, options = {}) {
  let csrf = cookie("csrftoken");
  if (options.method && options.method !== "GET" && !csrf) {
    await fetch("/api/csrf/", { credentials: "same-origin" });
    csrf = cookie("csrftoken");
  }
  const headers = {
    "Content-Type": "application/json",
    ...(options.method && options.method !== "GET"
      ? { "X-CSRFToken": decodeURIComponent(csrf) }
      : {}),
    ...(options.headers || {}),
  };
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers,
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    throw new Error("The store is unavailable. Please try again.");
  }
  if (!response.ok)
    throw Object.assign(new Error(data.error || "Please try again."), {
      status: response.status,
    });
  return data;
}
const waUrl = (
  phone,
  text = "Assalam o Alaikum, KTrustmart ke product ke bare mein maloomat chahiye.",
) =>
  `https://wa.me/${String(phone || "")
    .replace(/\D/g, "")
    .replace(/^0/, "92")}?text=${encodeURIComponent(text)}`;
const heroPhoto = new URL(
  "./photos/photo-1600607687939-ce8a6c25118c.webp",
  import.meta.url,
).href;
const heroSlides = [
  {
    image: heroPhoto,
    eyebrow: "THE HOME EDIT",
    title: (
      <>
        Make room for
        <br />
        everyday beauty.
      </>
    ),
  },
  {
    image: new URL(
      "./photos/photo-1600210492486-724fe5c67fb0.webp",
      import.meta.url,
    ).href,
    eyebrow: "THOUGHTFUL DETAILS",
    title: (
      <>
        A calmer home
        <br />
        starts here.
      </>
    ),
  },
  {
    image: new URL(
      "./photos/photo-1600566753086-00f18fb6b3ea.webp",
      import.meta.url,
    ).href,
    eyebrow: "MADE FOR EVERYDAY",
    title: (
      <>
        Find the little
        <br />
        things that last.
      </>
    ),
  },
];
const featureImages = [
  new URL("./photos/photo-1556911220-e15b29be8c8f.webp", import.meta.url).href,
  new URL("./photos/photo-1578500494198-246f612d3b3d.webp", import.meta.url)
    .href,
  new URL("./photos/photo-1618220179428-22790b461013.webp", import.meta.url)
    .href,
];
const storageTiles = [
  {
    title: "Calm kitchen corners",
    category: "kitchen-accessories",
    image: new URL(
      "./photos/photo-1565538810643-b5bdb714032a.webp",
      import.meta.url,
    ).href,
  },
  {
    title: "A little more order",
    category: "storage-organization",
    image: new URL(
      "./photos/photo-1603199506016-b9a594b593c0.webp",
      import.meta.url,
    ).href,
  },
  {
    title: "Details for slow mornings",
    category: "bathroom-essentials",
    image: new URL(
      "./photos/photo-1600566752355-35792bedcfea.webp",
      import.meta.url,
    ).href,
  },
  {
    title: "Living room accents",
    category: "home-living",
    image: new URL(
      "./photos/photo-1600607687920-4e2a09cf159d.webp",
      import.meta.url,
    ).href,
  },
];
const socialPhotos = [
  new URL("./photos/photo-1513519245088-0e12902e5a38.webp", import.meta.url)
    .href,
  new URL("./photos/photo-1616486338812-3dadae4b4ace.webp", import.meta.url)
    .href,
  new URL("./photos/photo-1600607687644-c7171b42498f.webp", import.meta.url)
    .href,
  new URL("./photos/photo-1618221195710-dd6b41faaea6.webp", import.meta.url)
    .href,
];
const icons = {
  kitchen: CookingPot,
  bedroom: BedDouble,
  bathroom: Bath,
  storage: Boxes,
  home: Lamp,
  cleaning: SprayCan,
};
const features = [
  {
    image: featureImages[0],
    title: "Small details, warmer rooms.",
    copy: "Thoughtful home accents that bring a softer finish to the spaces you use every day.",
  },
  {
    image: featureImages[1],
    title: "Make everyday spaces yours.",
    copy: "Explore useful pieces chosen for comfort, calm and everyday living.",
  },
  {
    image: featureImages[2],
    title: "A little order goes a long way.",
    copy: "Simple storage and kitchen finds to keep your home feeling clear.",
  },
];
function cartLine(product, quantity) {
  return {
    id: product.id,
    name: product.name,
    price: product.sale_price || product.price,
    image: imageFor(product),
    quantity: Math.min(product.stock, 99, quantity),
    stock: product.stock,
    preview: product.preview,
  };
}
function WhatsApp() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        fill="currentColor"
        d="M16.04 3C8.9 3 3.1 8.76 3.1 15.85c0 2.27.6 4.49 1.75 6.46L3 29l6.9-1.8a13.02 13.02 0 0 0 6.14 1.54h.01c7.13 0 12.94-5.77 12.94-12.86A12.8 12.8 0 0 0 16.04 3Zm0 23.56h-.01c-1.9 0-3.76-.51-5.38-1.48l-.39-.23-4.09 1.07 1.09-3.96-.25-.4a10.64 10.64 0 0 1-1.66-5.71c0-5.9 4.83-10.7 10.78-10.7 2.88 0 5.58 1.12 7.62 3.15a10.6 10.6 0 0 1 3.16 7.56c0 5.9-4.84 10.7-10.87 10.7Zm5.92-8.02c-.32-.16-1.9-.93-2.2-1.04-.3-.1-.52-.16-.74.16-.22.32-.84 1.04-1.03 1.25-.19.21-.38.24-.7.08-.32-.16-1.35-.5-2.58-1.6-.95-.84-1.6-1.87-1.79-2.19-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.55.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.74-1.78-1.01-2.43-.27-.64-.54-.55-.74-.56h-.63c-.22 0-.57.08-.87.4-.3.32-1.14 1.1-1.14 2.69 0 1.59 1.17 3.12 1.33 3.33.16.21 2.3 3.5 5.57 4.9.78.34 1.39.54 1.86.69.78.25 1.49.21 2.05.13.63-.09 1.9-.78 2.17-1.54.27-.77.27-1.43.19-1.56-.08-.13-.3-.21-.62-.37Z"
      />
    </svg>
  );
}
function DealTimer({ end }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.ceil((Date.parse(end) - now) / 1000));
  return (
    <span className="deal-timer">
      <Clock3 size={17} />
      {Math.floor(s / 3600)}h {Math.floor(s / 60) % 60}m {s % 60}s left
    </span>
  );
}
export default function App() {
  const [data, setData] = useState(
    showcase
      ? example
      : {
          store: {
            name: "KTrustmart.shop",
            tagline: "Home essentials, thoughtfully chosen.",
            announcement_text:
              "Thoughtful home essentials · Cash on Delivery nationwide · Need help choosing? WhatsApp us",
            hero_title: "Timeless pieces for a beautiful home",
            hero_subtitle:
              "Everyday home and kitchen essentials, thoughtfully chosen for the way you live.",
            hero_image_url: "",
            accent_color: "#aa8241",
            background_color: "#ffffff",
            email: "khuzaimtrust@gmail.com",
            whatsapp: "03288837827",
            instagram: "https://www.instagram.com/kkmart.trust",
            tiktok: "https://www.tiktok.com/@kkmart.trust",
            delivery_fee: "200",
          },
          categories: [],
          products: [],
          deal: null,
        },
  );
  const [account, setAccount] = useState({ user: null, orders: [] });
  const [cart, setCart] = useState(initialCart);
  const [view, setView] = useState("home");
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [authDraft, setAuthDraft] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [authOpen, setAuthOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [paymentId, setPaymentId] = useState(null);
  const paymentMethods = data.payment_methods || [];
  const payment =
    paymentId === null
      ? paymentMethods[0]
      : paymentMethods.find((method) => method.id === paymentId);
  const paymentSummary = paymentMethods.map((m) => m.name).join(" · ");
  const [lastOrder, setLastOrder] = useState(null);
  const [detail, setDetail] = useState(null);
  const [saved, setSaved] = useState(() => readList(savedKey));
  const [sort, setSort] = useState("");
  const [status, setStatus] = useState(showcase ? "ready" : "loading");
  const [hydrated, setHydrated] = useState(showcase);
  const sync = useRef(Promise.resolve());
  const activeRequest = useRef(0);
  const currentCart = useRef(cart);
  currentCart.current = cart;
  const [menuOpen, setMenuOpen] = useState(false);
  const [giftStep, setGiftStep] = useState(0);
  const [giftAnswers, setGiftAnswers] = useState([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cartOpen || authOpen || menuOpen || detail) setNotice("");
  }, [cartOpen, authOpen, menuOpen, detail]);
  useEffect(() => {
    if (!authOpen) {
      setAuthMode("login");
      setAuthDraft({ name: "", email: "", password: "" });
    }
  }, [authOpen]);
  const menuPanel = usePanel(menuOpen, () => setMenuOpen(false));
  const authPanel = usePanel(authOpen, () => setAuthOpen(false));
  const bagPanel = usePanel(cartOpen, () => setCartOpen(false));
  const loadAccount = async (merge = true) => {
    const id = ++activeRequest.current;
    const next = await api("/api/account/");
    const stored = next.user && merge ? await api("/api/account/cart/") : null;
    if (id !== activeRequest.current) return;
    if (stored) {
      const merged = new Map(stored.items.map((i) => [i.id, i]));
      currentCart.current.forEach((i) =>
        merged.set(i.id, {
          ...i,
          quantity: Math.max(i.quantity, merged.get(i.id)?.quantity || 0),
        }),
      );
      setCart([...merged.values()]);
    }
    setAccount(next);
    setHydrated(true);
  };
  const loadStore = async () => {
    try {
      const storeData = await api("/api/store/");
      if (
        !storeData.store ||
        !Array.isArray(storeData.products) ||
        !Array.isArray(storeData.categories)
      )
        throw Error();
      setData(storeData);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };
  const started = useRef(false);
  useEffect(() => {
    if (showcase || started.current) return;
    started.current = true;
    loadStore();
    loadAccount().catch(() =>
      setNotice("Could not load your account. Refresh to reconnect."),
    );
  }, []);
  const cartItems = useMemo(
    () =>
      status === "ready"
        ? cart.flatMap((item) => {
            const p = data.products.find((p) => p.id === item.id);
            return p?.stock ? [cartLine(p, item.quantity)] : [];
          })
        : cart,
    [data.products, status, cart],
  );
  useEffect(() => {
    if (!hydrated || status !== "ready") return;
    if (!account.user) {
      saveList(cartKey, cartItems);
      return;
    }
    saveList(cartKey, []);
    const items = cartItems.map(({ id, quantity }) => ({ id, quantity }));
    sync.current = sync.current
      .then(() =>
        api("/api/account/cart/save/", {
          method: "POST",
          body: JSON.stringify({ items }),
        }),
      )
      .catch(() =>
        setNotice("Bag could not sync. Please check your connection."),
      );
  }, [hydrated, account.user, cartItems, status]);
  useEffect(() => {
    saveList(savedKey, saved);
  }, [saved]);
  const counted = useRef("");
  useEffect(() => {
    if (showcase || counted.current === view + activeCat) return;
    counted.current = view + activeCat;
    api("/api/metrics/", {
      method: "POST",
      body: JSON.stringify({ event: "page_view" }),
    }).catch(() => {});
  }, [view, activeCat]);
  useEffect(() => {
    for (const [key, value] of [
      ["--gold", data.store.accent_color],
      ["--store-bg", data.store.background_color],
      ["--store-text", data.store.text_color],
      ["--store-header", data.store.header_color],
      ["--store-footer", data.store.footer_color],
    ])
      if (/^#[0-9a-f]{6}$/i.test(value || ""))
        document.documentElement.style.setProperty(key, value);
  }, [data.store]);
  useEffect(() => {
    if (!data.next_price_change || status !== "ready") return;
    const timer = setTimeout(
      loadStore,
      Math.min(
        2147483647,
        Math.max(1000, Date.parse(data.next_price_change) - Date.now() + 200),
      ),
    );
    return () => clearTimeout(timer);
  }, [data, status]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4200);
    return () => clearTimeout(id);
  }, [notice]);
  const go = (next, cat = "", order = "", push = true) => {
    setNotice("");
    if (push)
      history.pushState(
        { next, cat, order },
        "",
        next === "home"
          ? location.pathname
          : "#" + next + (cat ? "/" + cat : ""),
      );
    setMenuOpen(false);
    setCartOpen(false);
    setDetail(null);
    setAuthOpen(false);
    setQuery("");
    setActiveCat(cat);
    setView(next);
    setSort(order);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  useEffect(() => {
    const restore = () => {
      const [page, cat] = location.hash.slice(1).split("/");
      go(
        ["shop", "saved"].includes(page) ? page : "home",
        cat,
        history.state?.order || "",
        false,
      );
      if (["shop", "saved"].includes(page))
        setQuery(history.state?.search || "");
    };
    if (location.hash) restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  const visible = useMemo(() => {
    const items = data.products.filter(
      (p) =>
        (view !== "saved" || saved.includes(p.id)) &&
        (!activeCat || p.category_slug === activeCat) &&
        [p.name, p.category, p.description]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
    if (sort === "best") return items.filter((p) => p.section === "best");
    const price = (p) => Number(p.sale_price || p.price);
    return sort
      ? items.sort((a, b) => (price(a) - price(b)) * (sort === "low" ? 1 : -1))
      : items;
  }, [data.products, saved, view, activeCat, query, sort]);
  const cartCount = cartItems.reduce((n, i) => n + i.quantity, 0);
  const subtotal = cartItems.reduce(
    (n, i) => n + Number(i.price) * i.quantity,
    0,
  );
  const delivery =
    data.store.free_delivery_from &&
    subtotal >= Number(data.store.free_delivery_from)
      ? 0
      : Number(data.store.delivery_fee || 0);
  const previewBag = cartItems.some((i) => i.preview);
  const announcementItems = (data.store.announcement_text || "")
    .split("·")
    .map((i) => i.trim())
    .filter(Boolean);
  const home = data.store.homepage || {};
  const brandName = data.store.name.replace(/\.shop$/i, "");
  const brandText = brandName.toUpperCase();
  const customBrand = brandText !== "KTRUSTMART";
  const wordmark = customBrand ? (
    brandName
  ) : (
    <>
      KTRUST<span className="gold">MART</span>
    </>
  );
  useEffect(() => {
    document.title =
      data.store.name + (showcase ? " | Design demo" : " | Home essentials");
  }, [data.store.name]);
  const blocks = data.blocks || {};
  const photos = (kind, defaults) =>
    (blocks[kind] || [])
      .map((b) => ({
        ...b,
        image: b.image || defaults[b.slot]?.image,
        category: b.category || defaults[b.slot]?.category || "",
      }))
      .filter((b) => b.image);
  const banners = photos("hero", heroSlides);
  if (data.store.hero_image_url && banners.length)
    banners[0].image = data.store.hero_image_url;
  const highlights = photos("feature", features);
  const tiles = photos("tile", storageTiles);
  const gallery = photos(
    "social",
    socialPhotos.map((image) => ({ image })),
  );
  const trending = data.products
    .filter((p) => p.trending && p.stock)
    .slice(0, 6);
  const picks = trending.length
    ? trending
    : data.products
        .filter((p) => p.stock && p.section === "featured")
        .slice(0, 6);
  const trendItems = picks.length
    ? picks
    : data.products.filter((p) => p.stock && p.preview).slice(8, 14);
  const arrivals = data.products.filter((p) => p.section === "new");
  const hasBest = data.products.some((p) => p.section === "best");
  const add = (product) => {
    if (!product.stock) return setNotice("This item is out of stock.");
    const prior = cartItems.find((i) => i.id === product.id);
    if (!prior && cartItems.length >= 30)
      return setNotice("Your bag can hold 30 different items.");
    if (prior && prior.quantity >= Math.min(99, product.stock))
      return setNotice("Maximum quantity reached.");
    setCart(
      prior
        ? cartItems.map((i) =>
            i === prior ? { ...i, quantity: i.quantity + 1 } : i,
          )
        : [...cartItems, cartLine(product, 1)],
    );
    if (!showcase)
      api("/api/metrics/", {
        method: "POST",
        body: JSON.stringify({ event: "cart" }),
      }).catch(() => {});
    setNotice("Added to your bag.");
  };
  const card = (item) => (
    <ProductCard
      key={item.id}
      item={item}
      onAdd={add}
      onView={(p) => setDetail(p.id)}
      saved={saved.includes(item.id)}
      onSave={(p) => {
        const remove = saved.includes(p.id);
        setSaved(remove ? saved.filter((id) => id !== p.id) : [...saved, p.id]);
        setNotice(
          remove ? "Removed from saved items." : "Saved on this device.",
        );
      }}
    />
  );
  const updateQty = (id, amount) =>
    setCart(
      cartItems
        .map((i) =>
          i.id === id
            ? { ...i, quantity: Math.min(i.stock, 99, i.quantity + amount) }
            : i,
        )
        .filter((i) => i.quantity > 0),
    );
  const [resendAt, setResendAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!resendAt) return;
    const update = () => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setRemaining(left);
      if (!left) setResendAt(0);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);
  async function resend() {
    setBusy(true);
    try {
      const result = await api("/api/account/send-code/", {
        method: "POST",
        body: JSON.stringify({
          email: authDraft.email,
          purpose: authMode === "reset" ? "reset" : "register",
        }),
      });
      setResendAt(Date.now() + 60000);
      const field = authPanel.current?.querySelector('input[name="code"]');
      if (field) {
        field.value = "";
        field.focus();
      }
      setNotice(result.message);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }
  const submitAuth = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      if (authMode === "login") {
        await api("/api/account/login/", {
          method: "POST",
          body: JSON.stringify({
            email: form.get("email"),
            password: form.get("password"),
          }),
        });
        await loadAccount();
        setAuthOpen(false);
        setNotice("You are signed in.");
      } else if (authMode === "register") {
        const draft = {
          name: form.get("name"),
          email: String(form.get("email")).trim().toLowerCase(),
          password: form.get("password"),
        };
        const result = await api("/api/account/send-code/", {
          method: "POST",
          body: JSON.stringify({ email: draft.email, purpose: "register" }),
        });
        setAuthDraft(draft);
        setAuthMode("verify-register");
        setResendAt(Date.now() + 60000);
        setNotice(result.message);
      } else if (authMode === "verify-register") {
        await api("/api/account/register/", {
          method: "POST",
          body: JSON.stringify({ ...authDraft, code: form.get("code") }),
        });
        await loadAccount();
        setAuthOpen(false);
        setNotice("Your account is verified and ready.");
      } else if (authMode === "forgot") {
        const email = String(form.get("email")).trim().toLowerCase();
        const result = await api("/api/account/send-code/", {
          method: "POST",
          body: JSON.stringify({ email, purpose: "reset" }),
        });
        setAuthDraft({ name: "", email, password: "" });
        setAuthMode("reset");
        setResendAt(Date.now() + 60000);
        setNotice(result.message);
      } else if (authMode === "reset") {
        await api("/api/account/reset-password/", {
          method: "POST",
          body: JSON.stringify({
            email: authDraft.email,
            code: form.get("code"),
            password: form.get("password"),
          }),
        });
        setAuthMode("login");
        setNotice("Password updated. Log in with your new password.");
      }
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };
  const checkout = async (e) => {
    e.preventDefault();
    setBusy(true);
    if (showcase || !payment) {
      setBusy(false);
      return setNotice("Choose an available payment method.");
    }
    const form = new FormData(e.currentTarget);
    try {
      await sync.current;
      const order = await api("/api/orders/", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          phone: form.get("phone"),
          city: form.get("city"),
          address: form.get("address"),
          note: form.get("note"),
          email: form.get("email"),
          payment_method: payment.kind,
          payment_channel: payment.name,
          payment_option_id: payment.id,
          transaction_id: form.get("transaction_id") || "",
          expected_total: (subtotal + delivery).toFixed(2),
          items: cartItems.map((x) => ({
            product_id: x.id,
            quantity: x.quantity,
          })),
        }),
      });
      setCart([]);
      setCartOpen(false);
      setLastOrder(order);
      setPaymentId(null);
      go("done");
      loadStore();
      setNotice(`Order ${order.reference} received.`);
      if (account.user)
        loadAccount(false).catch(() =>
          setNotice("Order received. Refresh your account to see it."),
        );
    } catch (error) {
      if (error.status === 409) loadStore();
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {announcementItems.length > 0 && (
        <div className="announcement">
          <div className="announcement-track">
            {[0, 1].map((copy) => (
              <div
                className="announcement-copy"
                aria-hidden={!!copy}
                key={copy}
              >
                {Array.from(
                  {
                    length: Math.max(
                      1,
                      Math.ceil(
                        230 / (data.store.announcement_text.length || 1),
                      ),
                    ),
                  },
                  (_, j) =>
                    announcementItems.map((item, i) => (
                      <React.Fragment key={j + "-" + i}>
                        <span aria-hidden={!!j}>{item}</span>
                        <i aria-hidden="true">✦</i>
                      </React.Fragment>
                    )),
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <header className={`site-header ${menuOpen ? "menu-active" : ""}`}>
        <div className="header-tools">
          <button
            className="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
          <button
            className="search-trigger"
            aria-label="Search products"
            onClick={() => {
              go("shop");
              setTimeout(() => document.querySelector("#search")?.focus(), 0);
            }}
          >
            <Search />
          </button>
        </div>
        <button
          className="brand"
          onClick={() => {
            go("home");
          }}
        >
          {data.store.logo ? (
            <img
              className="store-logo"
              src={data.store.logo}
              alt={data.store.name}
            />
          ) : (
            <>
              <span className="brand-mark">{brandText[0]}</span>
              <span>
                {wordmark}
                <small>HOME ESSENTIALS</small>
              </span>
            </>
          )}
        </button>
        <div className="header-actions">
          {!showcase && (
            <a
              className="admin-shortcut"
              href="/admin/"
              aria-label="Admin panel"
              title="Admin panel"
            >
              <ShieldCheck aria-hidden="true" />
              <span>Admin</span>
            </a>
          )}
          <button
            className="saved-link"
            aria-label="Saved items"
            onClick={() => go("saved")}
          >
            <Heart fill={saved.length ? "currentColor" : "none"} />
          </button>
          {!showcase && (
            <>
              <button
                aria-label="My account"
                onClick={() =>
                  account.user ? go("account") : setAuthOpen(true)
                }
              >
                <UserRound />
              </button>
            </>
          )}
          <button aria-label="Shopping bag" onClick={() => setCartOpen(true)}>
            <ShoppingBag />
            {cartCount > 0 && <small className="bag-count">{cartCount}</small>}
          </button>
        </div>
      </header>
      <nav
        ref={menuPanel}
        aria-label="Store menu"
        className={menuOpen ? "main-nav menu-open" : "main-nav"}
        aria-hidden={!menuOpen}
      >
        <div className="menu-title">
          Menu
          <button
            className="close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X />
          </button>
        </div>
        <button onClick={() => go("home")}>
          <House />
          Home
        </button>
        <button onClick={() => go("shop")}>
          <LayoutGrid />
          Shop all
        </button>
        {data.categories.map((c) => {
          const Icon =
            icons[c.icon] || icons[c.slug.split("-")[0]] || PackageCheck;
          return (
            <button key={c.id} onClick={() => go("shop", c.slug)}>
              <Icon />
              {c.name}
            </button>
          );
        })}
        <button onClick={() => go("saved")}>
          <Heart />
          Saved items ({saved.length})
        </button>
        {!showcase && (
          <>
            <a href={"mailto:" + data.store.email}>
              <Mail />
              Email us
            </a>
            <a href={waUrl(data.store.whatsapp)}>
              <WhatsApp />
              WhatsApp
            </a>
            <a className="menu-admin" href="/admin/">
              <ShieldCheck aria-hidden="true" />
              Admin panel
            </a>
          </>
        )}
      </nav>
      {menuOpen && (
        <div className="menu-scrim" onClick={() => setMenuOpen(false)} />
      )}
      {status === "error" && (
        <div role="alert" className="store-error">
          Unable to load the collection.{" "}
          <button onClick={loadStore}>Try again</button>
        </div>
      )}
      {status === "loading" && (
        <div className="loading-store" role="status">
          Loading the collection…
        </div>
      )}
      {(status === "ready" || view === "done") && (
        <>
          {view === "home" && (
            <main>
              <section className={banners.length ? "hero" : "hero no-banner"}>
                <div className="hero-copy">
                  <small className="eyebrow">THE {brandText} COLLECTION</small>
                  <h1>{data.store.hero_title}</h1>
                  <span className="gold-rule" />
                  <p>{data.store.hero_subtitle}</p>
                  <div className="hero-buttons">
                    <button
                      className="gold-button"
                      onClick={() =>
                        home.arrivals_visible === false && !hasBest
                          ? go("shop")
                          : hasBest
                            ? go("shop", "", "best")
                            : document
                                .querySelector(".arrivals")
                                ?.scrollIntoView()
                      }
                    >
                      {hasBest
                        ? "SHOP BESTSELLERS"
                        : home.arrivals_visible === false
                          ? "EXPLORE"
                          : "NEW ARRIVALS"}
                    </button>
                    <button
                      className="outline-button"
                      onClick={() => go("shop")}
                    >
                      SHOP ALL
                    </button>
                  </div>
                  <div className="hero-cats">
                    <small>SHOP BY CATEGORY</small>
                    <div>
                      {data.categories.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            go("shop", c.slug);
                          }}
                        >
                          {c.name.replace(/ essentials| accessories/i, "")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {banners.length > 0 && (
                  <Carousel kind="hero" delay={7200} slides={banners}>
                    {(slide, dots) => (
                      <>
                        <div className="hero-caption">
                          <small>{slide.label}</small>
                          <h2>{slide.title}</h2>
                          <button onClick={() => go("shop", slide.category)}>
                            EXPLORE THE COLLECTION <ArrowRight size={17} />
                          </button>
                        </div>
                        {dots}
                      </>
                    )}
                  </Carousel>
                )}
              </section>
              {home.trending_visible !== false && trendItems.length > 0 && (
                <Trending
                  items={trendItems}
                  card={card}
                  label={home.trending_label || "The daily edit"}
                  title={home.trending_title || "Trending now"}
                  shop={() => go("shop")}
                />
              )}
              {home.categories_visible !== false && (
                <section className="section categories-section">
                  <div className="section-label">
                    {home.categories_label || "CURATED COLLECTIONS"}
                  </div>
                  <h2 className="section-title">
                    <span />
                    {home.categories_title || "SHOP BY CATEGORY"}
                    <span />
                  </h2>
                  <div className="category-list">
                    {data.categories.map((c) => {
                      const Icon =
                        icons[c.icon] ||
                        icons[c.slug.split("-")[0]] ||
                        PackageCheck;
                      return (
                        <button
                          key={c.id}
                          onClick={() => {
                            go("shop", c.slug);
                          }}
                        >
                          <span className="category-icon">
                            {c.image ? (
                              <Photo
                                src={c.image}
                                alt={c.name}
                                loading="lazy"
                              />
                            ) : (
                              <Icon size={30} strokeWidth={1.2} />
                            )}
                          </span>
                          <b>{c.name}</b>
                        </button>
                      );
                    })}
                    {!data.categories.length && (
                      <p className="empty-note">
                        Collections are being updated.
                      </p>
                    )}
                  </div>
                </section>
              )}
              {home.arrivals_visible !== false && (
                <section className="section arrivals">
                  <div className="section-label">
                    {home.arrivals_label || "JUST ARRIVED"}
                  </div>
                  <h2 className="section-title">
                    <span />
                    {home.arrivals_title || "NEW ARRIVALS"}
                    <span />
                  </h2>
                  {arrivals.length ? (
                    <div className="product-grid">
                      {arrivals.slice(0, 8).map(card)}
                    </div>
                  ) : (
                    <p>New pieces are on the way.</p>
                  )}
                  <button className="view-all" onClick={() => go("shop")}>
                    VIEW ALL PRODUCTS
                  </button>
                </section>
              )}
              {highlights.length > 0 && (
                <Carousel kind="feature" slides={highlights} delay={6200}>
                  {(slide, dots) => (
                    <div className="feature-copy">
                      <small>{slide.label}</small>
                      <h2>{slide.title}</h2>
                      <p>{slide.body}</p>
                      <button
                        className="gold-button"
                        onClick={() => go("shop", slide.category)}
                      >
                        SHOP THE COLLECTION <ArrowRight size={17} />
                      </button>
                      {dots}
                    </div>
                  )}
                </Carousel>
              )}
              {data.deal && (
                <section className="deal-section">
                  <div className="deal-image">
                    <Photo src={imageFor(data.deal)} alt={data.deal.name} />
                  </div>
                  <div className="deal-copy">
                    <small>FEATURED OFFER · LIMITED TIME</small>
                    <h2>{data.deal.title}</h2>
                    <p>{data.deal.name}</p>
                    <strong>{money(data.deal.deal_price)}</strong>
                    <del>{money(data.deal.price)}</del>
                    <DealTimer end={data.deal.ends_at} />
                    <button
                      className="gold-button"
                      onClick={() => add(data.deal)}
                    >
                      SHOP THE DEAL
                    </button>
                  </div>
                </section>
              )}
              {home.promise_visible !== false && blocks.promise?.length > 0 && (
                <section className="section promise">
                  <div className="section-label">
                    {home.promise_label || "THE KTRUSTMART PROMISE"}
                  </div>
                  <h2 className="section-title">
                    <span />
                    {home.promise_title || "A BETTER WAY TO SHOP FOR HOME"}
                    <span />
                  </h2>
                  <div className="promise-grid">
                    {(blocks.promise || []).map((b, i) => {
                      const Icon = [
                        ShieldCheck,
                        CreditCard,
                        BadgeCheck,
                        CircleHelp,
                      ][i % 4];
                      return (
                        <article key={b.id}>
                          <Icon />
                          <h3>{b.title}</h3>
                          <p>{b.body}</p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
              {home.storage_visible !== false && tiles.length > 0 && (
                <section className="storage-showcase">
                  <div className="section-label">
                    {home.storage_label || "A PLACE FOR EVERYTHING"}
                  </div>
                  <h2 className="section-title">
                    <span />
                    {home.storage_title || "STORAGE & EVERYDAY ESSENTIALS"}
                    <span />
                  </h2>
                  <p className="storage-intro">
                    {home.storage_copy ||
                      "Small, useful details to help your home feel more considered."}
                  </p>
                  <div className="storage-grid">
                    {tiles.map((tile, i) => (
                      <button
                        className={`storage-tile storage-tile-${i}`}
                        key={tile.id}
                        onClick={() => {
                          go(
                            "shop",
                            data.categories.some(
                              (c) => c.slug === tile.category,
                            )
                              ? tile.category
                              : "",
                          );
                        }}
                      >
                        <img
                          src={tile.image}
                          alt={tile.title}
                          loading="lazy"
                          decoding="async"
                        />
                        <span>
                          <small>{tile.label}</small>
                          <b>{tile.title}</b>
                          <em>
                            EXPLORE <ArrowRight size={14} />
                          </em>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {home.faq_visible !== false && blocks.faq?.length > 0 && (
                <section className="section faq-section">
                  <div className="section-label">
                    {home.faq_label || "HERE TO HELP"}
                  </div>
                  <h2 className="section-title">
                    <span />
                    {home.faq_title || "FREQUENTLY ASKED QUESTIONS"}
                    <span />
                  </h2>
                  <div className="faq-layout">
                    <aside>
                      <small>
                        {home.support_label || "NEED HELP CHOOSING?"}
                      </small>
                      <h3>
                        {home.support_title || "A real person is here to help."}
                      </h3>
                      <p>
                        {home.support_copy ||
                          "Message us for product details, delivery questions or order support."}
                      </p>
                      <a
                        className="gold-button"
                        href={waUrl(data.store.whatsapp)}
                      >
                        CHAT ON WHATSAPP <ArrowRight size={16} />
                      </a>
                    </aside>
                    <div className="faq-list">
                      {(blocks.faq || []).map((b) => (
                        <details key={b.id}>
                          <summary>
                            {b.title}
                            <ChevronDown size={18} />
                          </summary>
                          <p>
                            {b.body.replaceAll(
                              "{delivery}",
                              money(data.store.delivery_fee),
                            )}
                          </p>
                        </details>
                      ))}
                    </div>
                  </div>
                </section>
              )}
              {home.intro_visible !== false && (
                <section className="store-intro">
                  <div className="section-label">
                    {home.intro_label || "KTRUSTMART HOME ESSENTIALS"}
                  </div>
                  <h2>
                    {home.intro_title ||
                      "Thoughtful finds for the way you live."}
                  </h2>
                  <p>
                    {home.intro_copy ||
                      "Explore useful home and kitchen essentials, with Cash on Delivery and advance payment available across Pakistan."}
                  </p>
                  <button
                    className="outline-button"
                    onClick={() => {
                      go("shop");
                    }}
                  >
                    SHOP ALL PRODUCTS
                  </button>
                </section>
              )}
              {home.gift_visible !== false && (
                <section className="gift-finder">
                  <div className="section-label">
                    {home.gift_label || "KTRUSTMART GIFT FINDER"}
                  </div>
                  <h2>{home.gift_title || "FIND A THOUGHTFUL GIFT"}</h2>
                  <p className="gift-lede">
                    {home.gift_copy ||
                      "A few quick choices to help narrow down a home essential."}
                  </p>
                  <div className="gift-card">
                    {giftStep > 0 && (
                      <button
                        className="gift-back"
                        onClick={() => {
                          setGiftStep(giftStep - 1);
                          setGiftAnswers(giftAnswers.slice(0, -1));
                        }}
                      >
                        ← Back
                      </button>
                    )}
                    {giftStep < 4 ? (
                      <>
                        <div className="gift-progress">
                          <span style={{ width: `${(giftStep + 1) * 25}%` }} />
                        </div>
                        <small className="gift-count">
                          0{giftStep + 1} / 04
                        </small>
                        <h3>
                          {
                            [
                              "Who is the gift for?",
                              "Which room are you shopping for?",
                              "What feel are you looking for?",
                              "What is your budget?",
                            ][giftStep]
                          }
                        </h3>
                        <div className="gift-options">
                          {[
                            [
                              ["For her", "her"],
                              ["For him", "him"],
                              ["For a couple", "couple"],
                              ["For parents", "parents"],
                              ["For a new home", "new-home"],
                              ["For kids", "kids"],
                            ],
                            [
                              ...data.categories.map((c) => [c.name, c.slug]),
                              ["Any room", ""],
                            ],
                            [
                              ["Soft & calm", "soft"],
                              ["Simple & minimal", "minimal"],
                              ["Useful & organised", "organised"],
                            ],
                            [
                              ["Under Rs. 1,000", "under-1000"],
                              ["Rs. 1,000–2,500", "1000-2500"],
                              ["Over Rs. 2,500", "over-2500"],
                              ["Any budget", "any"],
                            ],
                          ][giftStep].map(([label, value]) => (
                            <button
                              key={value}
                              onClick={() => {
                                const answers = [...giftAnswers];
                                answers[giftStep] = value;
                                setGiftAnswers(answers);
                                setGiftStep((step) => step + 1);
                              }}
                            >
                              {label}
                              <small>
                                {giftStep === 0
                                  ? [
                                      "A thoughtful little pick",
                                      "Useful everyday finds",
                                      "For a shared space",
                                      "A practical home touch",
                                      "For a fresh start",
                                      "Everyday favourites",
                                    ][
                                      [
                                        [
                                          "her",
                                          "him",
                                          "couple",
                                          "parents",
                                          "new-home",
                                          "kids",
                                        ].indexOf(value),
                                      ] || 0
                                    ]
                                  : giftStep === 1
                                    ? "Browse this collection"
                                    : giftStep === 2
                                      ? "Choose the feel"
                                      : "Set a comfortable range"}
                              </small>
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <small className="gift-count">YOUR GIFT EDIT</small>
                        <h3>A few thoughtful picks to start with.</h3>
                        {(() => {
                          const room = giftAnswers[1];
                          const budget = giftAnswers[3];
                          const matches = data.products.filter(
                            (p) =>
                              p.stock > 0 &&
                              (!room || p.category_slug === room) &&
                              (budget === "any" ||
                                !budget ||
                                (budget === "under-1000"
                                  ? Number(p.sale_price || p.price) < 1000
                                  : budget === "1000-2500"
                                    ? Number(p.sale_price || p.price) >= 1000 &&
                                      Number(p.sale_price || p.price) <= 2500
                                    : Number(p.sale_price || p.price) > 2500)),
                          );
                          const taste = {
                            soft: /lamp|planter|bed|glass|chair|sofa/i,
                            minimal: /black|clear|white|wood|bamboo|steel/i,
                            organised: /box|rack|tray|tree|caddy|set|trio/i,
                          }[giftAnswers[2]];
                          const occasion = {
                            "new-home": /set|cook|trio|tray/i,
                            parents: /chair|pot|lamp|sofa/i,
                            couple: /sofa|bed|plate|trio/i,
                            kids: /lunch|planter|ice cube/i,
                          }[giftAnswers[0]];
                          const rank = (p) =>
                            Number(taste?.test(p.name) || false) +
                            Number(occasion?.test(p.name) || false);
                          matches.sort((a, b) => rank(b) - rank(a));
                          return matches.length ? (
                            <div className="gift-picks">
                              {matches.slice(0, 3).map(card)}
                            </div>
                          ) : (
                            <p>
                              No matching items. Try another room or budget.
                            </p>
                          );
                        })()}
                        <button
                          className="gift-reset"
                          onClick={() => {
                            setGiftAnswers([]);
                            setGiftStep(0);
                          }}
                        >
                          START AGAIN
                        </button>
                      </>
                    )}
                  </div>
                </section>
              )}
              {home.experience_visible !== false && (
                <section className="experience-section">
                  <div className="section-label">
                    {home.experience_label || "THE KTRUSTMART EXPERIENCE"}
                  </div>
                  <h2 className="section-title">
                    <span />
                    {home.experience_title || "REAL HOMES, REAL FEEDBACK"}
                    <span />
                  </h2>
                  {blocks.review?.length ? (
                    blocks.review.map((b) => (
                      <article className="review-placeholder" key={b.id}>
                        <h3>{b.title}</h3>
                        <p>{b.body}</p>
                        <b>{b.label}</b>
                      </article>
                    ))
                  ) : (
                    <div className="review-placeholder">
                      <h3>
                        {home.feedback_title ||
                          "Your first review could be here."}
                      </h3>
                      <p>
                        {home.feedback_copy ||
                          "We’ll share customer feedback after real orders are delivered. Have a question today? Our team is a WhatsApp message away."}
                      </p>
                      <a href={waUrl(data.store.whatsapp)}>
                        CHAT WITH {brandText} <ArrowRight size={15} />
                      </a>
                    </div>
                  )}
                </section>
              )}
              {data.store.instagram &&
                home.social_visible !== false &&
                gallery.length > 0 && (
                  <section className="section follow-section">
                    <div className="section-label">
                      {home.social_label || "@KKMART.TRUST"}
                    </div>
                    <h2 className="section-title">
                      <span />
                      {home.social_title || "FOLLOW KTRUSTMART"}
                      <span />
                    </h2>
                    <div className="follow-grid">
                      {gallery.map(({ id, image, title }, i) => (
                        <a
                          key={id}
                          href={data.store.instagram}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open KTrustmart on Instagram: home edit ${i + 1}`}
                        >
                          <img
                            src={image}
                            alt={`KTrustmart home inspiration ${i + 1}`}
                            loading="lazy"
                            decoding="async"
                          />
                          <span>{title}</span>
                        </a>
                      ))}
                    </div>
                    <a
                      className="follow-link"
                      href={data.store.instagram}
                      target="_blank"
                      rel="noreferrer"
                    >
                      FOLLOW ON INSTAGRAM <ArrowRight size={15} />
                    </a>
                  </section>
                )}
              {!showcase && (
                <>
                  <section className="newsletter">
                    <div>
                      <small>
                        {home.support_label || "NEED HELP CHOOSING?"}
                      </small>
                      <h2>
                        {home.support_title || "A real person is here to help."}
                      </h2>
                    </div>
                    <a
                      className="gold-button"
                      href={waUrl(data.store.whatsapp)}
                    >
                      CHAT ON WHATSAPP <ArrowRight size={15} />
                    </a>
                  </section>
                </>
              )}
            </main>
          )}

          {["shop", "saved"].includes(view) && (
            <main className="shop-page">
              <div className="shop-top">
                <div>
                  <small>THE COLLECTION</small>
                  <h1>
                    {view === "saved"
                      ? "Saved items"
                      : sort === "best"
                        ? "Best sellers"
                        : data.categories.find((c) => c.slug === activeCat)
                            ?.name || "Shop all"}
                  </h1>
                  <p>
                    {visible.length} {visible.length === 1 ? "item" : "items"}
                    {view === "saved" ? " saved on this device" : ""}
                  </p>
                </div>
                <div className="shop-tools">
                  <label className="search-box">
                    <Search size={21} />
                    <input
                      id="search"
                      type="search"
                      aria-label="Search products"
                      value={query}
                      onChange={(e) => {
                        const search = e.target.value;
                        setQuery(search);
                        history.replaceState({ ...history.state, search }, "");
                      }}
                      placeholder="Search products"
                    />
                  </label>
                  <label className="sort-box">
                    <SlidersHorizontal size={18} />
                    <select
                      aria-label="Sort products"
                      value={sort}
                      onChange={(e) => {
                        const order = e.target.value;
                        setSort(order);
                        history.replaceState({ ...history.state, order }, "");
                      }}
                    >
                      <option value="">Newest</option>
                      <option value="low">Price · low to high</option>
                      <option value="high">Price · high to low</option>
                      {hasBest && <option value="best">Best sellers</option>}
                    </select>
                  </label>
                </div>
              </div>
              {view === "shop" && (
                <div className="shop-categories">
                  <select
                    className="mobile-categories"
                    aria-label="Product category"
                    value={activeCat}
                    onChange={(e) =>
                      go("shop", e.target.value, sort === "best" ? "" : sort)
                    }
                  >
                    <option value="">All categories</option>
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {[{ slug: "", name: "All products" }, ...data.categories].map(
                    (c) => (
                      <button
                        key={c.slug}
                        aria-pressed={activeCat === c.slug}
                        className={activeCat === c.slug ? "on" : ""}
                        onClick={() =>
                          go("shop", c.slug, sort === "best" ? "" : sort)
                        }
                      >
                        {c.name}
                      </button>
                    ),
                  )}
                </div>
              )}
              {visible.length ? (
                <div className="product-grid">{visible.map(card)}</div>
              ) : (
                <div className="empty-shop">
                  <Search size={27} />
                  <h2>
                    {view === "saved" && !saved.length
                      ? "Your saved list is empty."
                      : "No matching items."}
                  </h2>
                  <button className="outline-button" onClick={() => go("shop")}>
                    SHOW ALL PRODUCTS
                  </button>
                </div>
              )}
            </main>
          )}
          {view === "account" && (
            <main className="account-page">
              <small>YOUR ACCOUNT</small>
              <h1>Welcome, {account.user?.name}</h1>
              <p>{account.user?.email}</p>
              <button
                className="outline-button"
                onClick={async () => {
                  try {
                    await sync.current;
                    await api("/api/account/logout/", {
                      method: "POST",
                      body: "{}",
                    });
                    setAccount({ user: null, orders: [] });
                    setCart([]);
                    go("home");
                    setNotice("You have signed out.");
                  } catch (e) {
                    setNotice(e.message);
                  }
                }}
              >
                SIGN OUT
              </button>
              <h2>Order history</h2>
              {account.orders.length ? (
                account.orders.map((o) => (
                  <article className="order-row" key={o.reference}>
                    <div>
                      <b>{o.reference}</b>
                      <small>
                        {new Date(o.created_at).toLocaleDateString()} ·{" "}
                        {o.status}
                      </small>
                      <small>
                        {o.items
                          .map((i) => `${i.name} × ${i.quantity}`)
                          .join(" · ")}
                      </small>
                    </div>
                    <b>{money(o.total)}</b>
                  </article>
                ))
              ) : (
                <p>
                  No orders yet. Orders placed while signed in will appear here.
                </p>
              )}
            </main>
          )}
          {view === "done" && (
            <main className="done-page">
              <Check size={38} />
              <small>ORDER RECEIVED</small>
              <h1>Thank you for shopping with us.</h1>
              <p>
                Order reference <b>{lastOrder?.reference}</b> · Total{" "}
                {money(lastOrder?.total)}
              </p>
              <p>Our team will contact you to confirm the details.</p>
              <a
                className="gold-button"
                href={waUrl(
                  data.store.whatsapp,
                  `Assalam o Alaikum, I just placed order ${lastOrder?.reference} on KTrustmart. Please confirm it.`,
                )}
              >
                CONFIRM ON WHATSAPP
              </a>
              <button className="outline-button" onClick={() => go("home")}>
                BACK TO HOME
              </button>
            </main>
          )}
        </>
      )}
      {!showcase && (
        <>
          <footer className="site-footer">
            <div className="footer-main">
              <div>
                <div className="footer-brand">{wordmark}</div>
                <p>{data.store.tagline}</p>
                <a href={waUrl(data.store.whatsapp)}>
                  WhatsApp: {data.store.whatsapp}
                </a>
              </div>
              <div>
                <b>SHOP</b>
                <button onClick={() => go("shop")}>All products</button>
                <button onClick={() => go("home")}>Home essentials</button>
                <button onClick={() => setCartOpen(true)}>
                  Shopping bag ({cartCount})
                </button>
              </div>
              <div>
                <b>HELP</b>
                <a href={`mailto:${data.store.email}`}>Contact us</a>
                <a href={waUrl(data.store.whatsapp)}>Delivery & orders</a>
                <a href={waUrl(data.store.whatsapp)}>Returns & support</a>
              </div>
              <div>
                <b>FOLLOW {brandText}</b>
                <div className="social-links">
                  {data.store.facebook && (
                    <a href={data.store.facebook} aria-label="Facebook">
                      <Facebook />
                    </a>
                  )}
                  {data.store.instagram && (
                    <a href={data.store.instagram} aria-label="Instagram">
                      <Instagram />
                    </a>
                  )}
                  {data.store.tiktok && (
                    <a href={data.store.tiktok} aria-label="TikTok">
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M14.2 3v11.1a4.2 4.2 0 1 1-3.2-4.08"
                          stroke="#25F4EE"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M16.5 3c.4 2.5 1.9 4.1 4.5 4.5"
                          stroke="#FE2C55"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                        <path
                          d="M13.7 3v11.1a4.2 4.2 0 1 1-3.2-4.08M16 3c.4 2.5 1.9 4.1 4.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </a>
                  )}
                </div>
                <small>{data.store.email}</small>
              </div>
            </div>
            <div className="footer-bottom">
              © {new Date().getFullYear()} {data.store.name}. All rights
              reserved.
              <span>{paymentSummary}</span>
            </div>
          </footer>

          <div className="support-dock">
            <a
              className="email-support"
              href={`mailto:${data.store.email}`}
              aria-label={`Email support: ${data.store.email}`}
              title={`Email ${data.store.email}`}
            >
              <Mail size={22} />
            </a>
            <a
              className="whatsapp-support"
              href={waUrl(data.store.whatsapp)}
              aria-label={`WhatsApp support: ${data.store.whatsapp}`}
              title={`WhatsApp ${data.store.whatsapp}`}
            >
              <WhatsApp />
            </a>
          </div>
        </>
      )}
      {showcase && (
        <footer className="demo-footer">
          <div className="footer-brand">{wordmark}</div>
          <p>
            Design demo · Sample prices only. Orders and payments are disabled.
          </p>
          <nav aria-label="Demo navigation">
            <button onClick={() => go("home")}>Home</button>
            <button onClick={() => go("shop")}>Collection</button>
            <button onClick={() => go("saved")}>
              Saved items ({saved.length})
            </button>
          </nav>
        </footer>
      )}
      {detail && data.products.find((p) => p.id === detail) && (
        <Details
          item={data.products.find((p) => p.id === detail)}
          add={add}
          onClose={() => setDetail(null)}
        />
      )}
      {cartOpen && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <aside
            ref={bagPanel}
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            className="cart-panel"
          >
            <div className="panel-heading">
              <div>
                <small>YOUR BAG</small>
                <h2>Shopping bag ({cartCount})</h2>
              </div>
              <button
                className="close"
                aria-label="Close"
                onClick={() => setCartOpen(false)}
              >
                <X />
              </button>
            </div>
            {cartItems.length ? (
              <>
                <div className="cart-lines">
                  {cartItems.map((item) => (
                    <div className="cart-line" key={item.id}>
                      <Photo src={item.image} alt={item.name} />
                      <div>
                        <b>{item.name}</b>
                        <small>{money(item.price)}</small>
                        <div className="quantity">
                          <button
                            aria-label={"Decrease " + item.name}
                            disabled={busy}
                            onClick={() => updateQty(item.id, -1)}
                          >
                            {item.quantity === 1 ? (
                              <Trash2 size={16} />
                            ) : (
                              <Minus size={16} />
                            )}
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            aria-label={"Increase " + item.name}
                            disabled={
                              busy || item.quantity >= Math.min(99, item.stock)
                            }
                            onClick={() => updateQty(item.id, 1)}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>
                      <b>{money(Number(item.price) * item.quantity)}</b>
                    </div>
                  ))}
                </div>
                <div className="checkout-wrap">
                  <div className="totals">
                    <span>Subtotal</span>
                    <b>{money(subtotal)}</b>
                  </div>
                  {!showcase && (
                    <>
                      <div className="totals">
                        <span>Delivery</span>
                        <b>{delivery ? money(delivery) : "Free"}</b>
                      </div>
                      <div className="totals grand">
                        <span>Total</span>
                        <b>{money(subtotal + delivery)}</b>
                      </div>
                    </>
                  )}
                  {showcase ? (
                    <div className="preview-note">
                      This bag is saved on this device only. Orders and payments
                      are disabled.
                      <button onClick={() => setCartOpen(false)}>
                        Continue browsing
                      </button>
                    </div>
                  ) : previewBag ? (
                    <div className="preview-note">
                      Preview items can’t be ordered.{" "}
                      <button
                        onClick={() =>
                          setCart(cartItems.filter((i) => !i.preview))
                        }
                      >
                        Remove preview items
                      </button>
                    </div>
                  ) : (
                    <form className="checkout-form" onSubmit={checkout}>
                      <fieldset disabled={busy}>
                        <h3>Delivery details</h3>
                        <input
                          required
                          name="name"
                          defaultValue={account.user?.name || ""}
                          aria-label="Full name"
                          placeholder="Full name"
                        />
                        <input
                          required
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          inputMode="tel"
                          pattern="03[0-9]{9}"
                          aria-label="Mobile number (03XXXXXXXXX)"
                          placeholder="Mobile number (03XXXXXXXXX)"
                        />
                        <input
                          required
                          name="city"
                          minLength="2"
                          maxLength="80"
                          aria-label="City"
                          placeholder="City"
                        />
                        <textarea
                          required
                          name="address"
                          maxLength="350"
                          minLength="4"
                          aria-label="Complete delivery address"
                          placeholder="Complete delivery address"
                        />
                        <input
                          name="email"
                          type="email"
                          defaultValue={account.user?.email || ""}
                          aria-label="Email (optional)"
                          placeholder="Email (optional)"
                        />
                        <input
                          name="note"
                          aria-label="Delivery note (optional)"
                          placeholder="Delivery note (optional)"
                        />
                        <h3>Payment method</h3>
                        <div className="payment-options">
                          {paymentMethods.map((method) => (
                            <label className="pay-choice" key={method.id}>
                              <input
                                type="radio"
                                name="payment_method"
                                required
                                value={method.id}
                                checked={payment?.id === method.id}
                                onChange={() => setPaymentId(method.id)}
                              />
                              <span>{method.name}</span>
                            </label>
                          ))}
                        </div>
                        {!payment && (
                          <p role="status" className="advance-note">
                            {paymentMethods.length
                              ? "Please select an available payment method."
                              : "Checkout is temporarily unavailable. Your bag is saved."}
                          </p>
                        )}
                        {payment &&
                          (payment.kind === "ADVANCE" ||
                            payment.instructions) && (
                            <div className="advance-note" aria-live="polite">
                              {payment.account_title && (
                                <div>
                                  Recipient <b>{payment.account_title}</b>
                                </div>
                              )}
                              {payment.account_number && (
                                <div>
                                  Account{" "}
                                  <b dir="ltr">{payment.account_number}</b>
                                </div>
                              )}
                              {payment.instructions ||
                                (payment.kind === "ADVANCE" &&
                                  !payment.account_number &&
                                  (data.store.advance_note || (
                                    <a
                                      href={waUrl(
                                        data.store.whatsapp,
                                        "Please share your " +
                                          payment.name +
                                          " payment details.",
                                      )}
                                    >
                                      Request payment details on WhatsApp before
                                      paying.
                                    </a>
                                  )))}
                            </div>
                          )}
                        {payment?.requires_reference && (
                          <input
                            key={payment.id}
                            name="transaction_id"
                            maxLength="80"
                            required
                            minLength="4"
                            aria-label="Transaction ID"
                            placeholder="Transaction ID"
                            autoComplete="off"
                          />
                        )}
                        <button
                          className="gold-button full"
                          disabled={
                            !payment || busy || status !== "ready" || !hydrated
                          }
                        >
                          {busy ? "PLACING ORDER…" : "PLACE ORDER"}
                        </button>
                      </fieldset>
                    </form>
                  )}
                </div>
              </>
            ) : (
              <div className="empty-bag">
                <ShoppingBag />
                <h3>Your bag is waiting.</h3>
                <p>Find something lovely for your home.</p>
                <button
                  className="gold-button"
                  onClick={() => {
                    setCartOpen(false);
                    go("shop");
                  }}
                >
                  SHOP THE COLLECTION
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
      {!showcase && authOpen && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAuthOpen(false);
          }}
        >
          <section
            ref={authPanel}
            role="dialog"
            aria-modal="true"
            aria-label="Customer account"
            className={
              ["verify-register", "reset"].includes(authMode)
                ? "auth-panel otp-panel"
                : "auth-panel"
            }
          >
            <button
              className="close"
              aria-label="Close"
              onClick={() => setAuthOpen(false)}
            >
              <X />
            </button>
            {["verify-register", "reset"].includes(authMode) ? (
              <div className="otp-heading">
                <span className="otp-envelope">
                  <Mail aria-hidden="true" />
                </span>
                <small>KTRUSTMART</small>
                <h2>
                  {authMode === "reset"
                    ? "Reset your password"
                    : "Check your inbox"}
                </h2>
                <p>
                  {authMode === "reset"
                    ? "If this account exists, we sent a code to"
                    : "We sent a 6-digit code to"}
                  <strong>{authDraft.email}</strong>
                </p>
              </div>
            ) : (
              <>
                <small>YOUR KTRUSTMART ACCOUNT</small>
                <h2>
                  {authMode === "login"
                    ? "Welcome back."
                    : authMode === "register"
                      ? "Create your account."
                      : "Reset your password."}
                </h2>
                <p>
                  {authMode === "forgot"
                    ? "We’ll email a one-time passcode if this address has an account."
                    : authMode === "register"
                      ? "Verify your email to save your bag and track orders."
                      : "See your orders and keep your shopping together."}
                </p>
              </>
            )}
            <form key={authMode} onSubmit={submitAuth}>
              {authMode === "login" && (
                <>
                  <input
                    required
                    name="email"
                    type="email"
                    aria-label="Email address"
                    placeholder="Email address"
                    autoComplete="email"
                  />
                  <input
                    required
                    name="password"
                    type="password"
                    aria-label="Password"
                    placeholder="Password"
                    autoComplete="current-password"
                  />
                </>
              )}
              {authMode === "register" && (
                <>
                  <input
                    required
                    name="name"
                    aria-label="Your name"
                    placeholder="Your name"
                    autoComplete="name"
                    defaultValue={authDraft.name}
                  />
                  <input
                    required
                    name="email"
                    type="email"
                    aria-label="Email address"
                    placeholder="Email address"
                    autoComplete="email"
                    defaultValue={authDraft.email}
                  />
                  <input
                    required
                    name="password"
                    type="password"
                    aria-label="Password"
                    placeholder="Password"
                    autoComplete="new-password"
                    minLength="8"
                  />
                </>
              )}
              {["verify-register", "reset"].includes(authMode) && (
                <label className="otp-box">
                  <span>One-time code</span>
                  <input
                    required
                    autoFocus
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    aria-label="6-digit email passcode"
                    placeholder="000000"
                    autoComplete="one-time-code"
                    onPaste={(e) => {
                      const digits = e.clipboardData
                        .getData("text")
                        .replace(/[^0-9]/g, "");
                      if (digits.length === 6) {
                        e.preventDefault();
                        e.currentTarget.value = digits;
                      }
                    }}
                    onInput={(e) => {
                      e.currentTarget.value = e.currentTarget.value.replace(
                        /[^0-9]/g,
                        "",
                      );
                    }}
                  />
                  <small>
                    <Clock3 size={15} /> Valid for 10 minutes
                  </small>
                </label>
              )}
              {authMode === "forgot" && (
                <input
                  required
                  name="email"
                  type="email"
                  aria-label="Email address"
                  placeholder="Email address"
                  autoComplete="email"
                />
              )}
              {authMode === "reset" && (
                <>
                  <input
                    required
                    name="password"
                    type="password"
                    aria-label="New password"
                    placeholder="New password"
                    autoComplete="new-password"
                    minLength="8"
                  />
                </>
              )}
              <button className="gold-button full" disabled={busy}>
                {busy
                  ? "PLEASE WAIT…"
                  : authMode === "login"
                    ? "LOG IN"
                    : authMode === "register"
                      ? "EMAIL ME A PASSCODE"
                      : authMode === "verify-register"
                        ? "VERIFY & CREATE ACCOUNT"
                        : authMode === "forgot"
                          ? "EMAIL RESET PASSCODE"
                          : "SAVE NEW PASSWORD"}
              </button>
            </form>
            {["reset", "verify-register"].includes(authMode) && (
              <button
                disabled={busy || remaining > 0}
                className="switch-auth"
                onClick={resend}
              >
                {remaining ? `Resend in ${remaining}s` : "Resend code"}
              </button>
            )}
            {authMode === "login" && (
              <button
                className="switch-auth"
                onClick={() => setAuthMode("forgot")}
              >
                Forgot your password?
              </button>
            )}
            {authMode === "login" && (
              <button
                className="switch-auth"
                onClick={() => {
                  setAuthDraft({ name: "", email: "", password: "" });
                  setAuthMode("register");
                }}
              >
                New here? Create an account
              </button>
            )}
            {authMode === "register" && (
              <button
                className="switch-auth"
                onClick={() => setAuthMode("login")}
              >
                Already have an account? Log in
              </button>
            )}
            {authMode === "verify-register" && (
              <button
                className="switch-auth"
                onClick={() => setAuthMode("register")}
              >
                Back to account details
              </button>
            )}
            {(authMode === "forgot" || authMode === "reset") && (
              <button
                className="switch-auth"
                onClick={() => setAuthMode("login")}
              >
                Back to log in
              </button>
            )}
          </section>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss message" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
