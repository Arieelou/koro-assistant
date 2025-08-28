const { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require("discord.js");
const config = require("../../../config.json");
const { brandEmbed } = require("../../lib/embeds");
const { readJson, writeJson } = require("../../utils/cache");
const crypto = require("crypto");
const logger = require("../../utils/logger");
const stripeServer = require("../../payments/stripeServer");

const CACHE_PATH = ".cache/catalog.json";

function hashProducts(products) {
  return crypto.createHash("sha256").update(JSON.stringify(products || []), "utf8").digest("hex");
}

function buildCatalogMainEmbed(products) {
  const categories = getProductCategories(products);
  const totalProducts = products.length;
  
  const description = [
    "**Welcome to our Product Store!**",
    "",
    "Discover our premium Minecraft products designed to enhance your server experience. From custom plugins to professional builds, we have everything you need.",
    "",
    "**📋 How to shop:**",
    "• Select a category from the dropdown below",
    "• Browse available products in that category", 
    "• Click 'Buy Now' to purchase securely with Stripe",
    "",
    "**💎 Why choose our products?**",
    "✅ **Professional Quality** — Tested and optimized for performance",
    "✅ **Instant Delivery** — Download immediately after purchase",
    "✅ **Full Support** — 30 days of free support included"
  ].join("\n");

  const fields = Object.entries(categories).map(([category, items]) => ({
    name: `${getCategoryEmoji(category)} **${category}**`,
    value: `${items.length} product(s) available`,
    inline: true
  }));

  const footerText = `© Bynex | ${totalProducts} products available | Secure payments by Stripe`;
  const embed = brandEmbed({ 
    title: `🛒 **Product Catalog**`, 
    description,
    fields,
    footerText 
  });
  
  return embed;
}

function buildCatalogSelectMenu(products) {
  const categories = getProductCategories(products);
  
  if (Object.keys(categories).length === 0) {
    return null;
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId("catalog:select")
    .setPlaceholder("🔍 Choose a product category...")
    .setMinValues(1)
    .setMaxValues(1);

  const options = Object.entries(categories).map(([category, items]) => ({
    label: category,
    value: category.toLowerCase().replace(/[^a-z0-9]/g, '_'),
    description: `${items.length} products available`,
    emoji: getCategoryEmoji(category)
  }));

  menu.addOptions(options);
  return new ActionRowBuilder().addComponents(menu);
}

function buildCategoryCatalogEmbed(products, categoryKey) {
  const categories = getProductCategories(products);
  const categoryName = Object.keys(categories).find(cat => 
    cat.toLowerCase().replace(/[^a-z0-9]/g, '_') === categoryKey
  );

  if (!categoryName || !categories[categoryName]) {
    return brandEmbed({
      title: "🛒 Category Not Found",
      description: "The requested product category could not be found.",
    });
  }

  const categoryProducts = categories[categoryName];
  const fields = categoryProducts.map(product => ({
    name: `${getCategoryEmoji(categoryName)} **${product.name}**`,
    value: [
      `**Price:** €${product.priceEUR}`,
      `**Description:** ${product.description}`,
      product.licensePolicy ? `**License:** ${product.licensePolicy}` : null
    ].filter(Boolean).join("\n"),
    inline: false
  }));

  const embed = brandEmbed({
    title: `${getCategoryEmoji(categoryName)} **${categoryName}** Products`,
    description: `Browse our selection of **${categoryName.toLowerCase()}** products:`,
    fields
  });

  return embed;
}

function buildCategoryButtons(products, categoryKey) {
  const categories = getProductCategories(products);
  const categoryName = Object.keys(categories).find(cat => 
    cat.toLowerCase().replace(/[^a-z0-9]/g, '_') === categoryKey
  );

  if (!categoryName || !categories[categoryName]) {
    return [];
  }

  const categoryProducts = categories[categoryName];
  const rows = [];

  // Boutons d'achat (max 5 par ligne)
  const buyButtons = categoryProducts.map(product => 
    new ButtonBuilder()
      .setCustomId(`catalog:buy:${product.sku}`)
      .setLabel(`Buy: €${product.priceEUR}`)
      .setStyle(ButtonStyle.Success)
      .setEmoji("💳")
  );

  // Diviser en lignes de 5 boutons maximum
  for (let i = 0; i < buyButtons.length; i += 5) {
    const row = new ActionRowBuilder();
    row.addComponents(buyButtons.slice(i, i + 5));
    rows.push(row);
  }

  // Bouton de retour
  const backRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("catalog:back")
      .setLabel("← Back to Categories")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("🔙")
  );
  rows.push(backRow);

  return rows;
}

function getProductCategories(products) {
  const categories = {};
  
  products.forEach(product => {
    const category = product.category || "Autres";
    if (!categories[category]) {
      categories[category] = [];
    }
    categories[category].push(product);
  });
  
  return categories;
}

function getCategoryEmoji(category) {
  const emojis = {
    "Plugin Minecraft": "🔧",
    "Map Minecraft": "🗺️",
    "Autres": "📦"
  };
  return emojis[category] || "📦";
}

async function ensureProductShowcase(client) {
  const channelId = config.productShowcaseChannelId;
  if (!channelId) return logger.warn("[catalog] productShowcaseChannelId is not configured");

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel) return logger.warn(`[catalog] Showcase channel not found: ${channelId}`);

  const products = config.products || [];
  const cache = readJson(CACHE_PATH, {});
  const hash = hashProducts(products);

  const embed = buildCatalogMainEmbed(products);
  const selectMenu = buildCatalogSelectMenu(products);
  const components = selectMenu ? [selectMenu] : [];

  if (cache.messageId) {
    const msg = await channel.messages.fetch(cache.messageId).catch(() => null);
    if (msg) {
      try {
        await msg.edit({ 
          content: `🛒 **Product Catalog** (${products.length} products available)`, 
          embeds: [embed], 
          components 
        });
        writeJson(CACHE_PATH, { messageId: msg.id, lastHash: hash });
        logger.success("[catalog] Showcase updated");
        return;
      } catch (e) {
        logger.warn("[catalog] Failed to update showcase, recreating", e?.message);
      }
    }
  }

  const message = await channel.send({ 
    content: `🛒 **Product Catalog** (${products.length} products available)`, 
    embeds: [embed], 
    components 
  });
  writeJson(CACHE_PATH, { messageId: message.id, lastHash: hash });
  logger.success(`[catalog] Showcase published (${message.id})`);
}

async function handleBuy(interaction, sku) {
  const products = config.products || [];
  const product = products.find((p) => p.sku === sku);
  if (!product) {
    return interaction.reply({ ephemeral: true, embeds: [brandEmbed({ title: "❌ Error", description: "Product not found." })] });
  }
  
  // Vérifier si l'utilisateur existe en base
  const db = require("../../services/database").getDatabase();
  if (db.isEnabled()) {
    let user = await db.getUserByDiscordId(interaction.user.id);
    if (!user) {
      user = await db.createUser(interaction.user.id, interaction.user.tag);
    }
  }
  
  try {
    await interaction.deferReply({ ephemeral: true });
    const session = await stripeServer.createCheckoutSession({
      discord_user_id: interaction.user.id,
      discord_username: interaction.user.username,
      sku: product.sku,
      name: product.name,
      description: product.description,
      priceEUR: product.priceEUR,
      deliverableFile: product.deliverableFile || null,
    });

    const embed = brandEmbed({
      title: "💳 Checkout Ready",
      description: `Your checkout session for **${product.name}** is ready.\nClick the button below to complete your payment.`,
      fields: [
        { name: "Price", value: `€${product.priceEUR}`, inline: true },
        { name: "Category", value: product.category || "Autres", inline: true },
        { name: "Security", value: "Secured by Stripe", inline: true },
      ],
    });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Pay now").setURL(session.url)
    );

    await interaction.editReply({ embeds: [embed], components: [row] });
  } catch (e) {
    await interaction.editReply({ embeds: [brandEmbed({ title: "❌ Error", description: "Failed to create checkout session. Please try again later." })] });
  }
}

module.exports = { 
  ensureProductShowcase, 
  buildCatalogMainEmbed,
  buildCatalogSelectMenu,
  buildCategoryCatalogEmbed,
  buildCategoryButtons,
  handleBuy,
  getProductCategories,
  getCategoryEmoji
};