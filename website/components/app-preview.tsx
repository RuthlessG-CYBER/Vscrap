"use client";
import { useState } from "react";
import Image from "next/image";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  Folder,
  House,
  Link2,
  ListMusic,
  Pause,
  Play,
  Plus,
  Settings,
  Wifi,
} from "lucide-react";

export function AppPreview() {
  const [tab, setTab] = useState<"home" | "queue" | "library">("home");
  const [paused, setPaused] = useState(false);
  return (
    <div
      className="phone"
      aria-label="Interactive illustration of VScrap. Sample media shown."
    >
      <div className="phone-status">
        <span>9:41</span>
        <span className="phone-camera" />
        <span>
          <Wifi size={12} /> ▰
        </span>
      </div>
      <div className="phone-content">
        <div className="phone-header">
          <div className="phone-brand">
            <Image src="/logo.svg" alt="" width={26} height={26} />
            vscrap.
          </div>
          <Settings size={17} />
        </div>
        <div className="phone-greeting">YOUR PERSONAL MEDIA SPACE</div>
        <h3>
          {tab === "library"
            ? "The keepers."
            : tab === "queue"
              ? "On its way."
              : "Found something good?"}
        </h3>
        {tab === "home" && (
          <>
            <p className="phone-muted">Give it a place in your collection.</p>
            <div className="mock-input">
              <Link2 size={14} />
              <span>Paste your media link here</span>
              <Plus size={15} />
            </div>
            <button className="phone-download" onClick={() => setTab("queue")}>
              <ArrowDownToLine size={14} /> Explore downloads{" "}
              <ArrowUpRight size={13} />
            </button>
            <div className="phone-stats">
              <div>
                <strong>12</strong>
                <span>SAVED FILES</span>
              </div>
              <div>
                <strong>2</strong>
                <span>IN THE QUEUE</span>
              </div>
              <div>
                <strong>
                  1.4<span> GB</span>
                </strong>
                <span>YOUR COLLECTION</span>
              </div>
            </div>
          </>
        )}
        <div className="phone-section-title">
          <span>
            {tab === "queue" ? "Download queue" : "Your recent finds"}
          </span>
          <span>{tab === "library" ? "12 files" : "VIEW ALL ↗"}</span>
        </div>
        <div className="media-art">
          <Image
            src="/landscape.svg"
            width={460}
            height={300}
            alt="Illustrated mountains and an alpine lake"
          />
          <span className="quality-badge">1080p</span>
          <span className="media-duration">02:48</span>
        </div>
        <div className="media-caption">
          <div>
            <strong>A little further from the everyday</strong>
            <span>VIDEO · 42.6 MB</span>
          </div>
          <span className="media-check">
            <Check size={13} />
          </span>
        </div>
        {tab === "queue" ? (
          <div className="mock-progress">
            <div className="progress-caption">
              <span>{paused ? "Paused" : "Downloading…"}</span>
              <button
                aria-label={
                  paused ? "Resume sample download" : "Pause sample download"
                }
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play size={14} /> : <Pause size={14} />}
              </button>
            </div>
            <div className="progress-track">
              <span />
            </div>
            <span>28.1 MB / 42.6 MB · Preview</span>
          </div>
        ) : (
          <div className="audio-preview">
            <span className="audio-art">
              <ListMusic size={21} />
            </span>
            <div>
              <strong>Sounds like a slow Sunday</strong>
              <span>AUDIO · 8.2 MB</span>
            </div>
            <Check size={13} />
          </div>
        )}
      </div>
      <div
        className="phone-tabs"
        role="tablist"
        aria-label="App preview screens"
      >
        {[
          { id: "home", icon: House, label: "Home" },
          { id: "queue", icon: ArrowDownToLine, label: "Queue" },
          { id: "library", icon: Folder, label: "Library" },
        ].map(({ id, icon: Icon, label }) => (
          <button
            role="tab"
            aria-selected={tab === id}
            key={id}
            onClick={() => setTab(id as typeof tab)}
            className={tab === id ? "active" : ""}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <span className="phone-home-bar" />
    </div>
  );
}
