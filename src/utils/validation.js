const logger = require("./logger");

/**
 * Validation utilities for bot configuration and inputs
 */

function validateDiscordToken(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: "Token is required and must be a string" };
  }
  
  if (token.includes('your_') || token === 'your_discord_bot_token_here') {
    return { valid: false, error: "Token appears to be a placeholder" };
  }
  
  if (!token.match(/^[A-Za-z0-9._-]{59,72}$/)) {
    return { valid: false, error: "Token format is invalid (should be 59-72 characters)" };
  }
  
  return { valid: true };
}

function validateDiscordId(id, type = "ID") {
  if (!id || typeof id !== 'string') {
    return { valid: false, error: `${type} is required and must be a string` };
  }
  
  if (!id.match(/^\d{17,19}$/)) {
    return { valid: false, error: `${type} format is invalid (should be 17-19 digits)` };
  }
  
  return { valid: true };
}

function validateSupabaseConfig(url, key) {
  const errors = [];
  
  if (!url || url.includes('your_')) {
    errors.push("SUPABASE_URL is missing or placeholder");
  } else if (!url.startsWith('https://') || !url.includes('.supabase.co')) {
    errors.push("SUPABASE_URL format appears invalid");
  }
  
  if (!key || key.includes('your_')) {
    errors.push("Supabase key is missing or placeholder");
  } else if (!key.startsWith('eyJ')) {
    errors.push("Supabase key format appears invalid");
  }
  
  return { valid: errors.length === 0, errors };
}

function validateStripeConfig(secretKey, webhookSecret) {
  const errors = [];
  
  if (secretKey && !secretKey.includes('your_')) {
    if (!secretKey.startsWith('sk_')) {
      errors.push("STRIPE_SECRET_KEY should start with 'sk_'");
    }
  }
  
  if (webhookSecret && !webhookSecret.includes('your_')) {
    if (!webhookSecret.startsWith('whsec_')) {
      errors.push("STRIPE_WEBHOOK_SECRET should start with 'whsec_'");
    }
  }
  
  return { valid: errors.length === 0, errors };
}

function validateEnvironment() {
  const issues = [];
  const warnings = [];
  
  // Discord validation
  const tokenValidation = validateDiscordToken(process.env.DISCORD_TOKEN || process.env.TOKEN);
  if (!tokenValidation.valid) {
    issues.push(`Discord Token: ${tokenValidation.error}`);
  }
  
  const clientIdValidation = validateDiscordId(process.env.DISCORD_APP_ID || process.env.CLIENT_ID, "Client ID");
  if (!clientIdValidation.valid) {
    issues.push(`Discord Client ID: ${clientIdValidation.error}`);
  }
  
  const guildIdValidation = validateDiscordId(process.env.GUILD_ID, "Guild ID");
  if (!guildIdValidation.valid) {
    issues.push(`Discord Guild ID: ${guildIdValidation.error}`);
  }
  
  // Supabase validation (optional)
  const supabaseValidation = validateSupabaseConfig(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
  );
  if (!supabaseValidation.valid) {
    warnings.push("Supabase configuration issues (bot will run in limited mode):");
    supabaseValidation.errors.forEach(error => warnings.push(`  - ${error}`));
  }
  
  // Stripe validation (optional)
  const stripeValidation = validateStripeConfig(
    process.env.STRIPE_SECRET_KEY,
    process.env.STRIPE_WEBHOOK_SECRET
  );
  if (!stripeValidation.valid) {
    warnings.push("Stripe configuration issues (payments will be disabled):");
    stripeValidation.errors.forEach(error => warnings.push(`  - ${error}`));
  }
  
  return { issues, warnings };
}

module.exports = {
  validateDiscordToken,
  validateDiscordId,
  validateSupabaseConfig,
  validateStripeConfig,
  validateEnvironment
};