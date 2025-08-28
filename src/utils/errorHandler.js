const logger = require("./logger");
const { brandEmbed, errorEmbed } = require("../lib/embeds");

/**
 * Centralized error handling utilities
 */

class BotError extends Error {
  constructor(message, code = 'UNKNOWN_ERROR', userMessage = null) {
    super(message);
    this.name = 'BotError';
    this.code = code;
    this.userMessage = userMessage || 'An unexpected error occurred. Please try again later.';
  }
}

class ValidationError extends BotError {
  constructor(message, field = null) {
    super(message, 'VALIDATION_ERROR', `Invalid input${field ? ` for ${field}` : ''}: ${message}`);
    this.field = field;
  }
}

class DatabaseError extends BotError {
  constructor(message, operation = null) {
    super(message, 'DATABASE_ERROR', 'Database operation failed. Please try again later.');
    this.operation = operation;
  }
}

class PermissionError extends BotError {
  constructor(message = 'Insufficient permissions') {
    super(message, 'PERMISSION_ERROR', 'You do not have permission to perform this action.');
  }
}

async function handleInteractionError(interaction, error) {
  logger.error('Interaction error:', {
    command: interaction.commandName || interaction.customId,
    user: interaction.user.tag,
    guild: interaction.guild?.name,
    error: error.message,
    stack: error.stack
  });
  
  let userMessage = 'An unexpected error occurred. Please try again later.';
  
  if (error instanceof BotError) {
    userMessage = error.userMessage;
  } else if (error.code === 'INTERACTION_TIMEOUT') {
    userMessage = 'This interaction has expired. Please try the command again.';
  } else if (error.code === 'MISSING_PERMISSIONS') {
    userMessage = 'I do not have the required permissions to perform this action.';
  }
  
  const embed = errorEmbed(userMessage);
  
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ embeds: [embed], ephemeral: true });
    } else {
      await interaction.reply({ embeds: [embed], ephemeral: true });
    }
  } catch (followupError) {
    logger.error('Failed to send error message to user:', followupError);
  }
}

function setupGlobalErrorHandlers() {
  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  });
  
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    // Don't exit in production, just log
    if (process.env.NODE_ENV === 'production') {
      logger.error('Uncaught exception in production, continuing...');
    } else {
      process.exit(1);
    }
  });
  
  process.on('warning', (warning) => {
    logger.warn('Node.js Warning:', warning.message);
  });
}

module.exports = {
  BotError,
  ValidationError,
  DatabaseError,
  PermissionError,
  handleInteractionError,
  setupGlobalErrorHandlers
};