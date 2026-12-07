import type { Category, Product } from "../types";
export const departments: Category[] = [
  {
    id: "Clothing",
    label: "Clothing & accessories",
    short: "Clothing",
    sub: "Made for your everyday",
    icon: "clothing",
  },
  {
    id: "Home",
    label: "Home & living",
    short: "Home",
    sub: "Make yourself at home",
    icon: "home",
  },
  {
    id: "Tech",
    label: "Tech & audio",
    short: "Tech",
    sub: "A little more connected",
    icon: "headphones",
  },
  {
    id: "Everyday",
    label: "Everyday essentials",
    short: "Everyday",
    sub: "The little things, considered",
    icon: "sun",
  },
];
const rawProducts: Omit<Product, "status" | "variants">[] = [
  {
    id: "studio-headphones",
    name: "Studio wireless headphones",
    brand: "SOUND & VISION",
    category: "Tech",
    price: 89,
    image: "headphones",
    alt: "Black over-ear headphones against a light studio background",
    colors: [["Midnight", "#232422"]],
    badge: "A good find",
    new: 7,
    description:
      "Your own little world, wherever the day takes you. A comfortable over-ear silhouette with a clean, understated finish.",
    details:
      "Over-ear wireless silhouette with soft cushioned ear cups, an adjustable headband, and a compact folding profile for everyday listening.",
  },
  {
    id: "everyday-runner",
    name: "The everyday runner",
    brand: "OFF DUTY",
    category: "Clothing",
    price: 120,
    image: "sneaker",
    alt: "Red and white athletic sneaker photographed against red",
    colors: [["Red", "#b92f30"]],
    sizes: ["38", "39", "40", "41", "42", "43", "44"],
    badge: "Just landed",
    new: 10,
    description:
      "A little energy for wherever you’re headed. An easy athletic profile, expressive color, and a silhouette that works with the rest of your week.",
    details:
      "Lace-up athletic sneaker with a cushioned sole and breathable fabric upper. Sizes listed in EU sizing.",
  },
  {
    id: "soft-light",
    name: "The bedside light",
    brand: "A ROOM OF YOUR OWN",
    category: "Home",
    price: 68,
    image: "lamp",
    alt: "Charcoal angled desk lamp against a soft white background",
    colors: [["Charcoal", "#626e70"]],
    badge: "Editors’ pick",
    new: 4,
    description:
      "A softer ending to the day. An uncomplicated little lamp that makes a quiet corner feel like your favorite corner.",
    details:
      "Compact angled table lamp designed for an occasional table or bedside in a matte charcoal finish.",
  },
  {
    id: "daily-pack",
    name: "The daily tote",
    brand: "GOING PLACES",
    category: "Everyday",
    price: 54,
    image: "backpack",
    alt: "Natural canvas everyday tote with long handles",
    colors: [["Sand", "#b9a58d"]],
    new: 5,
    description:
      "For the things that come with you. A simple, practical carry with a place for your daily essentials and a shape you’ll reach for again.",
    details:
      "Heavyweight natural canvas tote with wide carry handles and a structured flat-bottom profile.",
  },
  {
    id: "weekend-hoodie",
    name: "Weekend cotton hoodie",
    brand: "OFF DUTY",
    category: "Clothing",
    price: 75,
    image: "sweatshirt",
    alt: "Casual pullover hoodie with soft cotton texture",
    colors: [["Original", "#a39c91"]],
    sizes: ["XS", "S", "M", "L", "XL"],
    new: 9,
    description:
      "The one you leave by the door. A relaxed layer with a little room to move and a lot of reasons to wear it again.",
    details:
      "Relaxed-fit pullover hoodie in heavyweight brushed cotton with ribbed cuffs and a structured hood.",
  },
  {
    id: "daylight-camera",
    name: "Daylight digital camera",
    brand: "SOUND & VISION",
    category: "Tech",
    price: 249,
    image: "camera",
    alt: "Black interchangeable-lens digital camera with a large lens",
    colors: [["Black", "#242424"]],
    new: 8,
    description:
      "For the moments you want to keep. A compact camera concept that puts the joy of looking a little closer back in your hands.",
    details:
      "Compact interchangeable-lens digital camera silhouette with tactile top-plate dials and a matte black body.",
  },
  {
    id: "quiet-time",
    name: "The everyday watch",
    brand: "SLOW HOURS",
    category: "Everyday",
    price: 95,
    image: "watch",
    alt: "Minimal wristwatch on a light background",
    colors: [["Stone", "#dad7cf"]],
    new: 3,
    description:
      "A quieter way to keep time. A clear face, an easy silhouette, and just enough detail to feel considered.",
    details:
      "Analogue wristwatch with a brushed stone dial, slim case profile, and tonal strap.",
  },
  {
    id: "daily-ritual",
    name: "The daily care set",
    brand: "SMALL RITUALS",
    category: "Everyday",
    price: 38,
    image: "skincare",
    alt: "A selection of personal care products styled together",
    colors: [["Original", "#d7b18a"]],
    badge: "Little favorite",
    new: 6,
    description:
      "A few minutes, just for you. A considered set of everyday care essentials for making a little space in your routine.",
    details:
      "Coordinated set of daily personal-care bottles in warm amber and sandstone packaging.",
  },
  {
    id: "sun-days",
    name: "The weekend sunglasses",
    brand: "OFF DUTY",
    category: "Clothing",
    price: 42,
    image: "sunglasses",
    alt: "Contemporary sunglasses photographed on a warm surface",
    colors: [["Original", "#655043"]],
    new: 2,
    description:
      "For taking the long way home. A simple pair with a confident shape, ready for your next unplanned afternoon.",
    details:
      "Acetate-frame sunglasses in a warm tortoise tone designed for everyday bright afternoons.",
  },
  {
    id: "slow-chair",
    name: "The reading chair",
    brand: "A ROOM OF YOUR OWN",
    category: "Home",
    price: 185,
    image: "chair",
    alt: "Contemporary upholstered accent chair",
    colors: [["Original", "#a9b19a"]],
    new: 1,
    description:
      "An invitation to stay a while. An easy accent chair for a favorite book, a coffee, or doing absolutely nothing.",
    details:
      "Low-slung upholstered accent chair in muted sage fabric suited for reading corners and living spaces.",
  },
];

export const initialProducts: Product[] = rawProducts.map((p, index) => ({
  ...p,
  price: p.price * 100,
  status: "published",
  variants: p.colors.flatMap(([color], c) =>
    (p.sizes || ["One size"]).map((size, s) => ({
      id: p.id + "-" + c + "-" + s,
      sku: "CM-" + String(index + 1).padStart(3, "0") + "-" + c + s,
      color,
      size,
      stock: s === 5 ? 0 : index === 5 ? 3 : 12,
    })),
  ),
}));
