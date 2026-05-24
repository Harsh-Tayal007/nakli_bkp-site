import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Link2, Trash2, Plus, Loader2, Save, ShieldAlert,
  MessageSquare, Shield, Layers, ArrowLeft, RefreshCw
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLL = "homepage_config";
const DOC_ID = "footer";

const DEFAULT_FOOTER_CONFIG = {
  brandName: "HailBantai",
  brandDesc: "The definitive organic fan archive celebrating Emiway Bantai.",
  privacyLabel: "Privacy Policy",
  privacyHref: "/privacy",
  privacyEnabled: true,
  navigation: [
    { label: "Home", to: "/" },
    { label: "About", to: "/about" },
    { label: "Updates", to: "/updates" },
  ],
  team: [
    {
      name: "Harsh",
      links: [
        { platform: "github", href: "https://github.com/Harsh-Tayal007", enabled: true },
        { platform: "linkedin", href: "https://www.linkedin.com/in/harsh-tayal-619521247", enabled: true },
        { platform: "instagram", href: "https://www.instagram.com/harshisweeb/", enabled: true },
        { platform: "discord", href: "https://discord.gg/eZcF8eMu", enabled: true },
      ]
    },
    {
      name: "Kuldeep",
      links: [
        { platform: "github", href: "https://github.com/kuldeepvashisth", enabled: true },
        { platform: "linkedin", href: "https://www.linkedin.com/in/kuldeep-vashisth-974630380", enabled: true },
      ]
    }
  ],
  copyright: "© {year} HailBantai. All rights reserved.",
  builtText: "Built for the culture, by the fans.",
};

const labelStyle = {
  display: "block",
  fontFamily: "'DM Mono', monospace",
  fontSize: "11px",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: "rgba(255,255,255,0.55)",
  fontWeight: 500,
  marginBottom: "6px"
};

const inputStyle = (focused) => ({
  width: "100%",
  background: "rgba(255,255,255,0.05)",
  border: focused ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.08)",
  borderRadius: "8px",
  padding: "10px 14px",
  color: "#fff",
  fontSize: "13px",
  fontFamily: "'Inter', sans-serif",
  outline: "none",
  boxSizing: "border-box",
  transition: "border-color 0.15s ease"
});

export function FooterEditor() {
  const { showSuccess, showError } = useToast();
  const [focusedField, setFocusedField] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState(DEFAULT_FOOTER_CONFIG);

  const { data: dbData, loading, refetch } = useQuery(
    cacheKey("admin", "footer_config"),
    async () => {
      try {
        const doc = await databases.getDocument(DB, COLL, DOC_ID);
        if (doc && doc.config) {
          return JSON.parse(doc.config);
        }
      } catch (err) {
        if (err.code === 404) {
          // Document missing - create it dynamically below
          return DEFAULT_FOOTER_CONFIG;
        }
        throw err;
      }
      return DEFAULT_FOOTER_CONFIG;
    },
    { ttl: 30 * 1000 }
  );

  useEffect(() => {
    if (dbData) {
      setConfig(dbData);
    }
  }, [dbData]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // 1. Double check / Self-heal create
      try {
        await databases.getDocument(DB, COLL, DOC_ID);
        await databases.updateDocument(DB, COLL, DOC_ID, {
          config: JSON.stringify(config)
        });
      } catch (err) {
        if (err.code === 404) {
          await databases.createDocument(DB, COLL, DOC_ID, {
            config: JSON.stringify(config)
          });
        } else {
          throw err;
        }
      }
      
      showSuccess("Footer configuration saved successfully!");
      setCache(cacheKey("admin", "footer_config"), config, 30 * 1000);
      clearCache("footer"); // clear global public cache
      refetch();
    } catch (err) {
      showError("Failed to save footer: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Link modification functions
  const updateBrand = (field, value) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const addNavLink = () => {
    setConfig(prev => ({
      ...prev,
      navigation: [...prev.navigation, { label: "New Link", to: "/path", enabled: true }]
    }));
  };

  const updateNavLink = (index, field, value) => {
    setConfig(prev => {
      const copy = [...prev.navigation];
      copy[index] = { ...copy[index], [field]: value };
      return { ...prev, navigation: copy };
    });
  };

  const removeNavLink = (index) => {
    setConfig(prev => ({
      ...prev,
      navigation: prev.navigation.filter((_, i) => i !== index)
    }));
  };

  // Team modification functions
  const addTeamMember = () => {
    setConfig(prev => ({
      ...prev,
      team: [...prev.team, { name: "New Member", links: [] }]
    }));
  };

  const updateTeamMemberName = (index, name) => {
    setConfig(prev => {
      const copy = [...prev.team];
      copy[index] = { ...copy[index], name };
      return { ...prev, team: copy };
    });
  };

  const removeTeamMember = (index) => {
    setConfig(prev => ({
      ...prev,
      team: prev.team.filter((_, i) => i !== index)
    }));
  };

  const addTeamSocial = (memberIndex) => {
    setConfig(prev => {
      const copy = [...prev.team];
      const member = { ...copy[memberIndex] };
      member.links = [...member.links, { platform: "github", href: "https://", enabled: true }];
      copy[memberIndex] = member;
      return { ...prev, team: copy };
    });
  };

  const updateTeamSocial = (memberIndex, linkIndex, field, value) => {
    setConfig(prev => {
      const copy = [...prev.team];
      const member = { ...copy[memberIndex] };
      const links = [...member.links];
      links[linkIndex] = { ...links[linkIndex], [field]: value };
      member.links = links;
      copy[memberIndex] = member;
      return { ...prev, team: copy };
    });
  };

  const removeTeamSocial = (memberIndex, linkIndex) => {
    setConfig(prev => {
      const copy = [...prev.team];
      const member = { ...copy[memberIndex] };
      member.links = member.links.filter((_, i) => i !== linkIndex);
      copy[memberIndex] = member;
      return { ...prev, team: copy };
    });
  };

  if (loading && !dbData) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
        <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1.5s linear infinite" }} />
        <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading footer builder…</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>
      
      {/* ── Header ── */}
      <div style={{ display: "flex", flexDirection: "column", mdFlexDirection: "row", gap: "16px", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Layers style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
            <span style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: "11px",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#E8B84B",
              fontWeight: 500
            }}>
              Admin Console
            </span>
          </div>
          <h1 style={{
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontSize: "36px",
            fontWeight: 400,
            color: "#fff",
            margin: 0,
            lineHeight: 1.1
          }}>
            Footer Configuration
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", maxWidth: "560px", lineHeight: "1.5" }}>
            Control footer navigation links, brand statements, privacy policy routing, and team social accounts from the frontend.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            background: "#E8B84B",
            border: "none",
            color: "#111113",
            fontFamily: "'Inter', sans-serif",
            fontSize: "13px",
            fontWeight: 600,
            padding: "10px 20px",
            borderRadius: "8px",
            cursor: isSaving ? "not-allowed" : "pointer",
            transition: "all 0.15s ease",
            alignSelf: "flex-end"
          }}
          onMouseEnter={e => { if (!isSaving) e.currentTarget.style.background = "#dca93a"; }}
          onMouseLeave={e => { if (!isSaving) e.currentTarget.style.background = "#E8B84B"; }}
        >
          {isSaving ? <Loader2 style={{ height: "16px", width: "16px", animation: "spin 1s linear infinite" }} /> : <Save style={{ height: "16px", width: "16px" }} />}
          Save Footer Config
        </button>
      </div>

      {/* Grid Settings Layout */}
      <div style={{ display: "grid", gap: "24px", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))" }}>
        
        {/* Column 1: Brand & Details */}
        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          padding: "24px",
          borderRadius: "10px",
          border: "1px solid rgba(255, 255, 255, 0.07)",
          borderLeft: "3px solid #E8B84B",
          background: "rgba(255, 255, 255, 0.025)"
        }}>
          <h3 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontStyle: "italic", fontSize: "22px", color: "#fff" }}>
            Brand & Policies
          </h3>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <label style={labelStyle}>Brand Name</label>
            <input
              value={config.brandName || ""}
              onChange={e => updateBrand("brandName", e.target.value)}
              onFocus={() => setFocusedField("brandName")}
              onBlur={() => setFocusedField(null)}
              style={inputStyle(focusedField === "brandName")}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <label style={labelStyle}>Brand Description</label>
            <textarea
              value={config.brandDesc || ""}
              onChange={e => updateBrand("brandDesc", e.target.value)}
              onFocus={() => setFocusedField("brandDesc")}
              onBlur={() => setFocusedField(null)}
              style={{ ...inputStyle(focusedField === "brandDesc"), minHeight: "80px", resize: "vertical" }}
            />
          </div>

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "16px" }}>
            <h4 style={{ margin: "0 0 12px 0", fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 600, color: "#fff" }}>
              Privacy Link
            </h4>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelStyle}>Link Label</label>
                <input
                  value={config.privacyLabel || ""}
                  onChange={e => updateBrand("privacyLabel", e.target.value)}
                  onFocus={() => setFocusedField("privacyLabel")}
                  onBlur={() => setFocusedField(null)}
                  style={inputStyle(focusedField === "privacyLabel")}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelStyle}>Link Route / Href</label>
                <input
                  value={config.privacyHref || ""}
                  onChange={e => updateBrand("privacyHref", e.target.value)}
                  onFocus={() => setFocusedField("privacyHref")}
                  onBlur={() => setFocusedField(null)}
                  style={inputStyle(focusedField === "privacyHref")}
                />
              </div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px", color: "rgba(255,255,255,0.7)", fontFamily: "'Inter', sans-serif" }}>
              <input
                type="checkbox"
                checked={config.privacyEnabled !== false}
                onChange={e => updateBrand("privacyEnabled", e.target.checked)}
                style={{ accentColor: "#E8B84B" }}
              />
              Enable Privacy Link Button
            </label>
          </div>

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "16px" }}>
            <h4 style={{ margin: "0 0 12px 0", fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: 600, color: "#fff" }}>
              Copyrights & Subtitle
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelStyle}>Copyright Template</label>
                <input
                  value={config.copyright || ""}
                  onChange={e => updateBrand("copyright", e.target.value)}
                  onFocus={() => setFocusedField("copyright")}
                  onBlur={() => setFocusedField(null)}
                  style={inputStyle(focusedField === "copyright")}
                />
                <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.3)", marginTop: "4px" }}>
                  Use {"{year}"} for current calendar year
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelStyle}>Subtitle Text</label>
                <input
                  value={config.builtText || ""}
                  onChange={e => updateBrand("builtText", e.target.value)}
                  onFocus={() => setFocusedField("builtText")}
                  onBlur={() => setFocusedField(null)}
                  style={inputStyle(focusedField === "builtText")}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Navigation Links */}
        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          padding: "24px",
          borderRadius: "10px",
          border: "1px solid rgba(255, 255, 255, 0.07)",
          borderLeft: "3px solid #E8B84B",
          background: "rgba(255, 255, 255, 0.025)"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontStyle: "italic", fontSize: "22px", color: "#fff" }}>
              Navigation Lists
            </h3>
            <button
              onClick={addNavLink}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "6px",
                color: "#fff",
                fontSize: "11px",
                fontWeight: 600,
                padding: "4px 10px",
                cursor: "pointer",
                transition: "all 0.15s ease"
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = "#E8B84B"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"}
            >
              <Plus style={{ height: "12px", width: "12px" }} /> Add Link
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {config.navigation?.map((link, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  background: "rgba(255,255,255,0.015)",
                  border: "1px solid rgba(255,255,255,0.04)",
                  padding: "12px",
                  borderRadius: "8px"
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: "8px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <input
                      placeholder="Label"
                      value={link.label || ""}
                      onChange={e => updateNavLink(idx, "label", e.target.value)}
                      onFocus={() => setFocusedField(`nav-lbl-${idx}`)}
                      onBlur={() => setFocusedField(null)}
                      style={inputStyle(focusedField === `nav-lbl-${idx}`)}
                    />
                    <input
                      placeholder="Route/Href"
                      value={link.to || ""}
                      onChange={e => updateNavLink(idx, "to", e.target.value)}
                      onFocus={() => setFocusedField(`nav-route-${idx}`)}
                      onBlur={() => setFocusedField(null)}
                      style={inputStyle(focusedField === `nav-route-${idx}`)}
                    />
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "11px", color: "rgba(255,255,255,0.5)", fontFamily: "'Inter', sans-serif" }}>
                    <input
                      type="checkbox"
                      checked={link.enabled !== false}
                      onChange={e => updateNavLink(idx, "enabled", e.target.checked)}
                      style={{ accentColor: "#E8B84B" }}
                    />
                    Link Enabled
                  </label>
                </div>
                <button
                  onClick={() => removeNavLink(idx)}
                  style={{
                    background: "rgba(239,68,68,0.08)",
                    border: "1px solid rgba(239,68,68,0.2)",
                    borderRadius: "6px",
                    color: "#f47373",
                    padding: "6px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Trash2 style={{ height: "14px", width: "14px" }} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Team & Socials */}
        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          padding: "24px",
          borderRadius: "10px",
          border: "1px solid rgba(255, 255, 255, 0.07)",
          borderLeft: "3px solid #E8B84B",
          background: "rgba(255, 255, 255, 0.025)",
          gridColumn: "1 / -1" // occupy full span on wide screens
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontStyle: "italic", fontSize: "22px", color: "#fff" }}>
              Team Social Connect Links
            </h3>
            <button
              onClick={addTeamMember}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "6px",
                color: "#fff",
                fontSize: "11px",
                fontWeight: 600,
                padding: "4px 10px",
                cursor: "pointer",
                transition: "all 0.15s ease"
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = "#E8B84B"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"}
            >
              <Plus style={{ height: "12px", width: "12px" }} /> Add Member
            </button>
          </div>

          <div style={{ display: "grid", gap: "20px", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
            {config.team?.map((member, mIdx) => (
              <div
                key={mIdx}
                style={{
                  background: "rgba(255,255,255,0.01)",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderRadius: "10px",
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px"
                }}
              >
                {/* Member header */}
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <input
                    value={member.name || ""}
                    onChange={e => updateTeamMemberName(mIdx, e.target.value)}
                    onFocus={() => setFocusedField(`mem-${mIdx}`)}
                    onBlur={() => setFocusedField(null)}
                    style={{ ...inputStyle(focusedField === `mem-${mIdx}`), flex: 1 }}
                    placeholder="Member Name"
                  />
                  <button
                    onClick={() => removeTeamMember(mIdx)}
                    style={{
                      background: "rgba(239,68,68,0.08)",
                      border: "1px solid rgba(239,68,68,0.2)",
                      borderRadius: "6px",
                      color: "#f47373",
                      padding: "6px",
                      cursor: "pointer"
                    }}
                  >
                    <Trash2 style={{ height: "14px", width: "14px" }} />
                  </button>
                </div>

                {/* Social links of member */}
                <div style={{ borderTop: "1px solid rgba(255,255,255,0.04)", paddingTop: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                    <span style={{ fontSize: "11px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.4)" }}>
                      SOCIAL LINKS
                    </span>
                    <button
                      onClick={() => addTeamSocial(mIdx)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#E8B84B",
                        fontSize: "11px",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "2px"
                      }}
                    >
                      <Plus style={{ height: "10px", width: "10px" }} /> Add Link
                    </button>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {member.links?.map((link, lIdx) => (
                      <div key={lIdx} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {/* Selector */}
                        <select
                          value={link.platform || "github"}
                          onChange={e => updateTeamSocial(mIdx, lIdx, "platform", e.target.value)}
                          style={{
                            background: "rgba(255,255,255,0.05)",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: "6px",
                            color: "#fff",
                            padding: "6px",
                            fontSize: "11px",
                            outline: "none"
                          }}
                        >
                          <option value="github" style={{ background: "#111" }}>GitHub</option>
                          <option value="linkedin" style={{ background: "#111" }}>LinkedIn</option>
                          <option value="instagram" style={{ background: "#111" }}>Instagram</option>
                          <option value="discord" style={{ background: "#111" }}>Discord</option>
                          <option value="reddit" style={{ background: "#111" }}>Reddit</option>
                          <option value="twitter" style={{ background: "#111" }}>Twitter/X</option>
                        </select>

                        <input
                          placeholder="https://"
                          value={link.href || ""}
                          onChange={e => updateTeamSocial(mIdx, lIdx, "href", e.target.value)}
                          onFocus={() => setFocusedField(`url-${mIdx}-${lIdx}`)}
                          onBlur={() => setFocusedField(null)}
                          style={{
                            ...inputStyle(focusedField === `url-${mIdx}-${lIdx}`),
                            padding: "6px 8px",
                            fontSize: "12px",
                            flex: 1
                          }}
                        />

                        {/* Enable toggle */}
                        <input
                          type="checkbox"
                          checked={link.enabled !== false}
                          onChange={e => updateTeamSocial(mIdx, lIdx, "enabled", e.target.checked)}
                          style={{ accentColor: "#E8B84B", cursor: "pointer" }}
                          title="Link Enabled"
                        />

                        <button
                          onClick={() => removeTeamSocial(mIdx, lIdx)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "rgba(255,255,255,0.3)",
                            cursor: "pointer",
                            padding: "4px"
                          }}
                          onMouseEnter={e => e.currentTarget.style.color = "#f47373"}
                          onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.3)"}
                        >
                          <Trash2 style={{ height: "12px", width: "12px" }} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
