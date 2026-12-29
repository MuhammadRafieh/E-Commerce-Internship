import { Link } from 'react-router-dom'
import { ChevronLeft, Shield, Truck, RefreshCw, Mail, ArrowRight } from '../components/ui/Icons'

const PAGES = {
  shipping: {
    badge: 'Delivery Info',
    title: 'Shipping & Returns',
    subtitle: 'Fast, reliable shipping across Pakistan and easy 30-day returns.',
    icon: Truck,
    sections: [
      {
        heading: 'Standard & Express Delivery',
        body: 'Orders are processed within 24 hours on business days. Standard shipping takes 3–5 business days (free on orders over Rs 50, otherwise Rs 9.99). Express delivery arrives within 1–2 business days in major cities.',
      },
      {
        heading: 'Order Tracking',
        body: 'Once your order is confirmed and dispatched, you can follow every step live from your My Orders page — from ordered to confirmed, dispatched, arrived at city, assigned to rider, and delivered.',
      },
      {
        heading: '30-Day Easy Returns',
        body: 'Unused items in original packaging may be returned or exchanged within 30 days of delivery. Contact our support team with your order ID to initiate a quick return or replacement.',
      },
    ],
  },
  'size-guide': {
    badge: 'Fit Reference',
    title: 'Size Guide',
    subtitle: 'Quick measurements to help you pick the right fit every time.',
    icon: Shield,
    sections: [
      {
        heading: 'Tops & T-Shirts (Chest / Length)',
        body: 'S: 36–38 in / 27 in · M: 38–40 in / 28 in · L: 40–42 in / 29 in · XL: 42–44 in / 30 in. If you are between sizes, choose the larger size for a relaxed fit.',
      },
      {
        heading: 'Footwear',
        body: 'Measure from heel to longest toe while standing. EU 40 (~25.5 cm) · EU 41 (~26 cm) · EU 42 (~26.5 cm) · EU 43 (~27.5 cm) · EU 44 (~28 cm).',
      },
      {
        heading: 'Accessories & Equipment',
        body: 'Watches, sunglasses, yoga mats, and home accessories list exact dimensions directly on each product detail page.',
      },
    ],
  },
  warranty: {
    badge: 'Buyer Protection',
    title: 'Warranty Policy',
    subtitle: 'Shop with confidence — every product is backed by our quality guarantee.',
    icon: RefreshCw,
    sections: [
      {
        heading: '12-Month Electronics Warranty',
        body: 'Headphones, speakers, keyboards, and smartwatches include a 12-month limited warranty covering manufacturing defects and hardware faults under normal use.',
      },
      {
        heading: 'What Is Covered',
        body: 'Defective parts, charging failures, and structural issues present on arrival or developing during normal use. Accidental damage, liquid submersion beyond rated specs, and normal wear are excluded.',
      },
      {
        heading: 'How to Claim',
        body: 'Send your order number, a brief description, and a photo or video of the issue via our Contact page or email rafieh123456@gmail.com. Approved claims receive a repair, replacement, or store credit.',
      },
    ],
  },
  careers: {
    badge: 'Join the Team',
    title: 'Careers',
    subtitle: 'Help us build a faster, smarter, and friendlier online shopping experience.',
    icon: Shield,
    sections: [
      {
        heading: 'Why Work With Us',
        body: 'We are a small, product-focused team based in Lahore building modern full-stack commerce with React, Node.js, PostgreSQL, and AI-assisted shopping.',
      },
      {
        heading: 'Open Areas',
        body: 'We welcome applications from full-stack developers, UI/UX designers, customer support specialists, and logistics coordinators.',
      },
      {
        heading: 'Apply',
        body: 'Share your portfolio or CV at rafieh123456@gmail.com with the role in the subject line.',
      },
    ],
  },
  press: {
    badge: 'Media & Brand',
    title: 'Press',
    subtitle: 'News, brand assets, and media contacts for Store.',
    icon: Mail,
    sections: [
      {
        heading: 'About Store',
        body: 'Store is a curated e-commerce destination delivering electronics, fashion, home & living, beauty, sports gear, and books with fast checkout and responsive support.',
      },
      {
        heading: 'Media Inquiries',
        body: 'For interviews, product features, partnerships, or official brand logos, reach out to rafieh123456@gmail.com.',
      },
    ],
  },
  privacy: {
    badge: 'Legal',
    title: 'Privacy Policy',
    subtitle: 'How we collect, protect, and respect your personal information.',
    icon: Shield,
    sections: [
      {
        heading: 'Data We Collect',
        body: 'We store only what is needed to run your account and fulfill orders: your name, email, hashed password, shipping address, cart, and order history.',
      },
      {
        heading: 'Security Measures',
        body: 'Passwords are protected with bcrypt hashing, sessions use HttpOnly cookies, verification OTPs and reset tokens are SHA-256 hashed with expiration, and all database queries are parameterized.',
      },
      {
        heading: 'Your Rights',
        body: 'You can update your profile and password anytime, or contact rafieh123456@gmail.com to request account or data deletion.',
      },
    ],
  },
  terms: {
    badge: 'Legal',
    title: 'Terms of Service',
    subtitle: 'Simple, transparent terms for using our storefront.',
    icon: Shield,
    sections: [
      {
        heading: 'Orders & Pricing',
        body: 'All product prices, discounts, and order totals are calculated and verified on the server from our product catalog at checkout.',
      },
      {
        heading: 'Account Responsibility',
        body: 'Keep your login credentials secure. New member accounts require email OTP verification or Gmail sign-in, and admin privileges require approval from the primary administrator.',
      },
      {
        heading: 'Changes & Contact',
        body: 'We may update these terms as the store grows. Questions can be sent anytime through our Contact page.',
      },
    ],
  },
}

export default function InfoPage({ slug }) {
  const page = PAGES[slug] || PAGES.warranty
  const Icon = page.icon

  return (
    <section className="max-w-4xl mx-auto px-4 py-10 sm:py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-200 mb-6 transition-colors"
      >
        <ChevronLeft size={16} />
        Back to Home
      </Link>

      <div className="bg-night-900 border border-night-700 rounded-2xl p-6 sm:p-10 mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/15 border border-primary-500/30 text-primary-300 text-xs font-semibold uppercase tracking-wider mb-4">
          <Icon size={14} />
          {page.badge}
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-white">{page.title}</h1>
        <p className="mt-3 text-sm sm:text-base text-gray-400 leading-relaxed max-w-2xl">
          {page.subtitle}
        </p>
      </div>

      <div className="space-y-4">
        {page.sections.map((section) => (
          <div
            key={section.heading}
            className="bg-night-900 border border-night-700 rounded-2xl p-5 sm:p-6"
          >
            <h2 className="text-lg font-semibold text-white mb-2">{section.heading}</h2>
            <p className="text-sm sm:text-base text-gray-400 leading-relaxed">{section.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 bg-night-900 border border-night-700 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white">Still have questions?</h3>
          <p className="text-sm text-gray-400 mt-0.5">Our team is happy to help you out.</p>
        </div>
        <Link
          to="/contact"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-500 transition-colors"
        >
          Contact Support
          <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  )
}
