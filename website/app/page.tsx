import Image from "next/image";
import {
  ArrowDownToLine,
  ArrowUpRight,
  AudioLines,
  Check,
  Clipboard,
  FolderHeart,
  Link2,
  MonitorSmartphone,
  SlidersHorizontal,
  Smartphone,
} from "lucide-react";
import { AppPreview } from "@/components/app-preview";
import { getDownloads } from "@/lib/downloads";

const repository = "https://github.com/RuthlessG-CYBER/vscrap";
const features = [
  {
    icon: SlidersHorizontal,
    title: "Your quality. Your call.",
    text: "Pick from available video and audio formats. Go for the best quality or keep it light on storage.",
    tag: "FLEXIBLE FORMATS",
  },
  {
    icon: FolderHeart,
    title: "A home for your favorites.",
    text: "Find, open, and share your saved media from one searchable library. Less scrolling, more enjoying.",
    tag: "LOCAL LIBRARY",
  },
  {
    icon: AudioLines,
    title: "Keep things moving.",
    text: "Pause, resume, and manage your download queue. Set simultaneous transfers to suit your connection.",
    tag: "YOU’RE IN CONTROL",
  },
];
const faqs = [
  [
    "What can I download with VScrap?",
    "VScrap supports direct HTTPS media links and supported share links, including YouTube, Instagram, and Facebook, through its backend. Available formats depend on the source. Only save content you own or have permission to download.",
  ],
  [
    "How do I install the Android app?",
    "Download the APK from this page, open it on your Android device, and follow the installation prompts. Your device may ask you to allow installations from your browser. You can turn that permission off after installing.",
  ],
  [
    "Do I need an account?",
    "VScrap does not require an end-user account. Media processing uses a backend server; if your build does not include a server address, add your own in Settings → Backend URL. Saved files stay in your device’s library.",
  ],
  [
    "Is VScrap available for iPhone?",
    "An iOS download will appear here when a public App Store release is available. The project’s source code is available on GitHub.",
  ],
];

export default function Home() {
  const downloads = getDownloads();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="header wrap">
        <a href="#" className="brand" aria-label="VScrap home">
          <Image src="/logo.svg" width={38} height={38} alt="" />
          <span>
            vscrap<span className="brand-dot">.</span>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#features">The good stuff</a>
          <a href="#how-it-works">How it works</a>
          <a href="#faq">FAQs</a>
        </nav>
        <a className="button button-dark nav-download" href="#download">
          Get the app <ArrowUpRight size={17} />
        </a>
      </header>
      <main id="main">
        <section className="hero wrap" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="status-dot" /> YOUR INTERNET. TO KEEP.
            </div>
            <h1 id="hero-title">
              Save the
              <br />
              good <span className="serif">stuff.</span>
              <span className="spark" aria-hidden="true">
                ✳
              </span>
            </h1>
            <p className="hero-description">
              That video. That sound. That thing you’ll want again.
              <br className="desktop-break" /> Give your favorite media a place
              of its own.
            </p>
            <div className="hero-actions">
              <a className="button button-blue" href="#download">
                Get VScrap for Android <ArrowDownToLine size={19} />
              </a>
              <a className="text-link" href="#how-it-works">
                Take a look around <ArrowUpRight size={16} />
              </a>
            </div>
            <div className="hero-notes">
              <span>
                <Check size={14} /> No account needed
              </span>
              <span>
                <Check size={14} /> Your files, on your device
              </span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span className="visual-label label-top">
              A LITTLE LESS SCROLL.
              <br />A LITTLE MORE KEEP.
            </span>
            <AppPreview />
            <div className="saved-note">
              <span className="saved-icon">
                <Check size={17} />
              </span>
              <div>
                Nice find. It’s yours to keep.
                <small>Saved to your library</small>
              </div>
            </div>
            <span className="visual-label label-bottom">
              YOUR NEXT FAVORITE APP ↗
            </span>
          </div>
        </section>
        <div className="source-strip">
          <div className="wrap source-inner">
            <span>
              FROM YOUR LINKS.
              <br />
              <b>TO YOUR LIBRARY.</b>
            </span>
            <div>
              <span className="source-symbol youtube">▶</span> YouTube
            </div>
            <div>
              <span className="source-symbol instagram">◎</span> Instagram
            </div>
            <div>
              <span className="source-symbol facebook">f</span> Facebook
            </div>
            <div>
              <Link2 size={23} /> Direct links
            </div>
            <span className="source-footnote">
              Supported links.
              <br />
              Available formats vary.
            </span>
          </div>
        </div>
        <section id="features" className="section wrap">
          <div className="section-heading">
            <div>
              <span className="eyebrow">SMALL APP. GOOD POSSIBILITIES.</span>
              <h2>
                Made for your
                <br />
                <span className="serif">“save that”</span> moments.
              </h2>
            </div>
            <p>
              No more lost links or endless searching.
              <br />
              Just your media, a little more organized.
            </p>
          </div>
          <div className="feature-grid">
            {features.map(({ icon: Icon, title, text, tag }, index) => (
              <article className="feature" key={title}>
                <div className="feature-top">
                  <Icon size={28} strokeWidth={1.5} />
                  <span>0{index + 1}</span>
                </div>
                <span className="micro">{tag}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="how-it-works" className="how-section">
          <div className="wrap how-inner">
            <div>
              <span className="eyebrow">FROM FOUND TO FAVORITE</span>
              <h2>
                Three steps.
                <br />
                <span className="serif">All yours.</span>
              </h2>
              <p>A good find deserves more than an open tab.</p>
              <a className="text-link" href="#download">
                Make room for the good stuff <ArrowUpRight size={17} />
              </a>
            </div>
            <ol className="steps">
              {[
                {
                  icon: Clipboard,
                  title: "Copy a link.",
                  text: "Find something worth keeping. Copy its supported media link.",
                },
                {
                  icon: SlidersHorizontal,
                  title: "Make it your way.",
                  text: "Paste it into VScrap and choose an available format and quality.",
                },
                {
                  icon: FolderHeart,
                  title: "Keep it close.",
                  text: "Download to your device. Find it in your library, ready when you are.",
                },
              ].map(({ icon: Icon, title, text }, i) => (
                <li key={title}>
                  <span className="step-number">0{i + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                  <Icon size={25} strokeWidth={1.5} />
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section className="section wrap faq-section" id="faq">
          <div>
            <span className="eyebrow">A FEW THINGS TO KNOW</span>
            <h2>
              Glad you
              <br />
              <span className="serif">asked.</span>
            </h2>
            <p>
              Still curious?{" "}
              <a
                className="inline-link"
                href={`${repository}/issues`}
                target="_blank"
                rel="noreferrer"
              >
                Let’s talk <ArrowUpRight size={14} />
              </a>
            </p>
          </div>
          <div className="faq-list">
            {faqs.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <span className="faq-plus" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section id="download" className="download-section wrap">
          <div className="download-mark" aria-hidden="true">
            ✳
          </div>
          <span className="eyebrow">A HOME FOR THE GOOD STUFF</span>
          <h2>
            Your favorites.
            <br />
            <span className="serif">Going places.</span>
          </h2>
          <p>Take your little corner of the internet with you.</p>
          <div className="download-actions">
            {downloads.android ? (
              <a
                className="button button-cream"
                href={downloads.android}
                download={
                  downloads.android.startsWith("/") ? "vscrap.apk" : undefined
                }
              >
                <Smartphone size={20} /> Download for Android{" "}
                <ArrowDownToLine size={18} />
              </a>
            ) : (
              <div className="download-pending">
                <span>
                  <Smartphone size={19} /> Android download coming soon
                </span>
                <a
                  href={`${repository}/releases`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Check releases <ArrowUpRight size={15} />
                </a>
              </div>
            )}
            {downloads.ios ? (
              <a
                className="button button-outline"
                href={downloads.ios}
                target="_blank"
                rel="noreferrer"
              >
                <MonitorSmartphone size={19} /> Get it for iPhone{" "}
                <ArrowUpRight size={17} />
              </a>
            ) : (
              <span className="ios-note">iOS · Not available yet</span>
            )}
          </div>
          <div className="download-footnote">
            Android APK · No account required
          </div>
          {downloads.android && (
            <p className="install-note">
              Open the APK on your Android device and follow the installation
              prompts.
              <br />
              Need a backend address? Add your server in the app’s Settings.
            </p>
          )}
        </section>
      </main>
      <footer className="wrap footer">
        <div>
          <a href="#" className="brand">
            <Image src="/logo.svg" width={30} height={30} alt="" />
            <span>vscrap.</span>
          </a>
          <p>Find it. Save it. Make it yours.</p>
        </div>
        <div className="footer-links">
          <a
            href={`${repository}/blob/main/Vscrap/PRIVACY.md`}
            target="_blank"
            rel="noreferrer"
          >
            Privacy <ArrowUpRight size={13} />
          </a>
          <a
            href={`${repository}/blob/main/Vscrap/TERMS.md`}
            target="_blank"
            rel="noreferrer"
          >
            Terms <ArrowUpRight size={13} />
          </a>
          <a href={repository} target="_blank" rel="noreferrer">
            GitHub <ArrowUpRight size={13} />
          </a>
        </div>
        <p className="footer-note">
          Only save media you own or have permission to download.
          <br />© {new Date().getFullYear()} VScrap. Made for your collection.
        </p>
      </footer>
    </>
  );
}
