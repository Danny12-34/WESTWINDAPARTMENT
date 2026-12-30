import { useEffect } from "react";

const BASE_URL = "https://westwindapartments.gkminvest.com";

const pages = {
  "/": {
    title: "Apartments in Kibagabaga, Kigali | West Wind Apartment",
    description:
      "Discover modern furnished apartments in Kibagabaga, Kigali, Rwanda. Explore West Wind Apartment and its comfortable living spaces.",
  },

  "/about": {
    title: "About West Wind Apartment | Kibagabaga, Kigali",
    description:
      "Learn about West Wind Apartment, offering modern furnished apartments and comfortable living spaces in Kibagabaga, Kigali, Rwanda.",
  },

  "/contact": {
    title: "Contact West Wind Apartment | Kibagabaga, Kigali",
    description:
      "Contact West Wind Apartment for apartment rental inquiries, availability and accommodation in Kibagabaga, Kigali, Rwanda.",
  },

  "/booking": {
    title: "Book an Apartment in Kibagabaga | West Wind Apartment",
    description:
      "Explore apartment availability and booking options at West Wind Apartment in Kibagabaga, Kigali, Rwanda.",
  },
};

function SEO({ path }) {
  useEffect(() => {
    const page = pages[path];
    const isPublic = Boolean(page);

    const title = page?.title || "West Wind Apartment";

    const description =
      page?.description || "West Wind Apartment, Kigali, Rwanda.";

    const url = `${BASE_URL}${path}`;

    document.title = title;

    function setMeta(attribute, name, content) {
      let element = document.querySelector(
        `meta[${attribute}="${name}"]`
      );

      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }

      element.setAttribute("content", content);
    }

    setMeta("name", "description", description);

    setMeta(
      "name",
      "robots",
      isPublic ? "index, follow" : "noindex, follow"
    );

    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", url);

    let canonical = document.querySelector(
      'link[rel="canonical"]'
    );

    if (isPublic) {
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }

      canonical.href = url;
    } else {
      canonical?.remove();
    }
  }, [path]);

  return null;
}

export default SEO;