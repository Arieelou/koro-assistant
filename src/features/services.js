const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { brandEmbed } = require("../lib/embeds");
const logger = require("../utils/logger");
const { syncFixedEmbed } = require("../utils/fixedEmbeds");
const config = require("../../config.json");

function sha256(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function readServicesContent() {
  const root = process.cwd();
  const jsonPath = path.join(root, "content", "services.json");
  
  if (fs.existsSync(jsonPath)) {
    try {
      const raw = fs.readFileSync(jsonPath, "utf8");
      const data = JSON.parse(raw);
      return { type: "json", raw, data };
    } catch (e) {
      logger.warn("services.json exists but could not be parsed");
      const raw = fs.readFileSync(jsonPath, "utf8");
      return { type: "json", raw, data: null };
    }
  }
  
  return { type: "none", raw: "", data: null };
}

function buildServicesMainEmbed(json) {
  const title = json.title || "Our Professional Services";
  const version = json.version ?? null;
  const lastUpdated = json.lastUpdated || new Date().toISOString();
  
  const description = [
    "🚀 **Transform Your Vision Into Reality**",
    "",
    "We specialize in **three core services** to bring your Minecraft vision to life. Whether you need custom development, professional builds, or a complete server solution, our expert team delivers exceptional results.",
    "",
    "**📋 How to get started:**",
    "• Select a service from the dropdown below to learn more",
    "• Open a ticket in <#1407818322703290532> when you're ready",
    "• Get a free consultation and custom quote",
    "",
    "**💎 Why choose us?**",
    "✅ **Expert Team** — Years of experience in Minecraft development",
    "✅ **Quality Guarantee** — We stand behind our work with ongoing support",
    "✅ **Complete Solutions** — From single plugins to entire server ecosystems"
  ].join("\n");

  const sections = Array.isArray(json.sections) ? json.sections : [];
  const fields = sections.slice(0, 3).map(section => ({
    name: `${section.emoji || "📋"} **${section.name}**`,
    value: `${section.items?.length || 0} feature(s) available`,
    inline: true
  }));

  const footerText = `© Bynex | Professional Minecraft Services | Last updated: ${new Date(lastUpdated).toLocaleDateString()}`;
  const embed = brandEmbed({ 
    title: `🎮 ${title}`, 
    description,
    fields,
    footerText 
  });
  
  return { embed, version, lastUpdated };
}

function buildServicesSelectMenu(json) {
  const sections = Array.isArray(json.sections) ? json.sections : [];
  
  if (sections.length === 0) {
    return null;
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId("services:select")
    .setPlaceholder("🔍 Choose a service to learn more...")
    .setMinValues(1)
    .setMaxValues(1);

  const options = sections.slice(0, 25).map(section => ({
    label: section.name,
    value: section.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
    description: `${section.items?.length || 0} features available`,
    emoji: section.emoji || "🔧"
  }));

  menu.addOptions(options);
  return new ActionRowBuilder().addComponents(menu);
}

function buildServicesCategoryEmbed(json, categoryKey) {
  const sections = Array.isArray(json.sections) ? json.sections : [];
  const section = sections.find(s => 
    s.name.toLowerCase().replace(/[^a-z0-9]/g, '_') === categoryKey
  );

  if (!section) {
    return brandEmbed({
      title: "🔧 Service Not Found",
      description: "The requested service category could not be found.",
    });
  }

  const items = Array.isArray(section.items) ? section.items : [];
  const fields = items.slice(0, 10).map((item, index) => ({
    name: `${section.emoji || "🔧"} Feature ${index + 1}`,
    value: item,
    inline: false
  }));

  // Ajouter un champ call-to-action
  fields.push({
    name: "🚀 **Ready to Get Started?**",
    value: [
      "**Next Steps:**",
      "🎫 Open a ticket in <#1407818322703290532>",
      "💬 Select the appropriate category for your project",
      "📋 Get a free consultation and custom quote",
      "",
      "**Our team is ready to bring your vision to life!**"
    ].join("\n"),
    inline: false
  });

  const embed = brandEmbed({
    title: `${section.emoji || "🔧"} ${section.name}`,
    description: `Discover what we can do for you with our **${section.name.toLowerCase()}** service:`,
    fields
  });

  return embed;
}

function buildServicesButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("services:back")
      .setLabel("← Back to Services")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("🔙"),
    new ButtonBuilder()
      .setCustomId("services:contact")
      .setLabel("Get Started")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("🚀")
  );
}

async function syncServicesMessage(client) {
  const channelId = config.servicesChannelId;
  if (!channelId) {
    logger.warn("[services] servicesChannelId is not configured; skipping services sync");
    return;
  }
  
  const content = readServicesContent();
  const hash = sha256(content.raw || "");
  
  let built;
  if (content.type === "json" && content.data) {
    built = buildServicesMainEmbed(content.data);
  } else {
    // Create default services content
    const defaultServices = {
      version: 1,
      title: "Our Professional Services",
      lastUpdated: new Date().toISOString(),
      sections: [
        {
          name: "Plugin Development",
          emoji: "🔧",
          items: [
            "**Custom Minecraft Plugins** — Tailored solutions for your server's unique needs",
            "**BungeeCord Solutions** — Network management and proxy configurations",
            "**API Integrations** — Connect your server with external services and databases",
            "**Performance Optimization** — Code review and server performance tuning",
            "**Custom Commands** — Unique commands and features for your community",
            "**Database Systems** — MySQL, SQLite, and MongoDB implementations"
          ]
        },
        {
          name: "Minecraft Building",
          emoji: "🏗️",
          items: [
            "**Professional Spawn Areas** — Impressive first impressions for your players",
            "**Hub Worlds** — Central areas connecting multiple game modes seamlessly",
            "**Adventure Maps** — Custom storylines with challenging quests and puzzles",
            "**PvP Arenas** — Competitive battlegrounds and tournament venues",
            "**Themed Builds** — Medieval, Modern, Fantasy, Sci-Fi, and custom styles",
            "**Terraforming** — Natural landscapes and custom terrain generation"
          ]
        },
        {
          name: "Complete Server Solutions",
          emoji: "🎮",
          items: [
            "**Mini-Games Servers** — Bed Wars, Sky Wars, Murder Mystery, and more",
            "**Factions Gameplay** — Territory control with custom features and mechanics",
            "**Survival Worlds** — Enhanced vanilla experience with quality-of-life improvements",
            "**SkyBlock Networks** — Island progression with unique challenges and rewards",
            "**Prison Servers** — Rank-up systems with custom mines and economic features",
            "**Roleplay Servers** — Immersive experiences with custom mechanics and storylines"
          ]
        }
      ]
    };
    built = buildServicesMainEmbed(defaultServices);
  }

  // Create components
  const selectMenu = content.data ? buildServicesSelectMenu(content.data) : null;
  const components = selectMenu ? [selectMenu] : [];

  await syncFixedEmbed(client, {
    slug: "services",
    channelId,
    payload: { 
      hash, 
      version: built.version, 
      lastUpdated: built.lastUpdated, 
      embed: built.embed,
      components 
    },
  });
}

module.exports = { 
  syncServicesMessage, 
  buildServicesMainEmbed,
  buildServicesSelectMenu,
  buildServicesCategoryEmbed, 
  buildServicesButtons,
  readServicesContent 
};