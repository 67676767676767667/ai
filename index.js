/**
 * PowerfulAI - A comprehensive AI engine
 * Combines NLP, Machine Learning, Neural Networks, and Agent Architecture
 */

const AIEngine = require('./src/core/engine');
const NLPProcessor = require('./src/nlp/processor');
const MachineLearning = require('./src/ml/trainer');
const Agent = require('./src/agents/agent');
const Utils = require('./src/utils/helpers');

class PowerfulAI {
  constructor(config = {}) {
    this.config = {
      modelSize: config.modelSize || 'large',
      learningRate: config.learningRate || 0.01,
      maxIterations: config.maxIterations || 1000,
      enableNLP: config.enableNLP !== false,
      enableML: config.enableML !== false,
      enableAgents: config.enableAgents !== false,
      ...config
    };

    this.engine = new AIEngine(this.config);
    this.nlp = this.config.enableNLP ? new NLPProcessor(this.config) : null;
    this.ml = this.config.enableML ? new MachineLearning(this.config) : null;
    this.agents = [];

    console.log('🤖 PowerfulAI initialized with config:', this.config);
  }

  /**
   * Process natural language input
   */
  async think(input) {
    if (!this.nlp) {
      throw new Error('NLP processor not enabled');
    }
    return await this.nlp.process(input);
  }

  /**
   * Produce a user-facing response based on NLP analysis
   */
  async respond(input, context = {}) {
    const analysis = await this.think(input);
    return {
      analysis,
      response: this._buildResponse(input, analysis, context)
    };
  }

  _buildResponse(input, analysis, context = {}) {
    const text = (input || '').trim();
    const lower = text.toLowerCase();
    const intent = analysis?.intent || 'unknown';
    const sentiment = analysis?.sentiment?.sentiment || 'neutral';
    const entities = Array.isArray(analysis?.entities) ? analysis.entities : [];
    const entitySummary = entities.length
      ? ` I also picked up ${entities.slice(0, 2).map(e => e.value || e).join(', ')}.`
      : '';
    const topic = text.length > 60 ? `${text.slice(0, 60).trim()}…` : text;

    if (lower.includes('what can you do') || lower.includes('help')) {
      return 'I can help with coding, debugging, explanations, brainstorming, and small AI tasks. I can also generate starter code and explain how it works.';
    }

    if (lower.includes('code') || lower.includes('function') || lower.includes('class') || lower.includes('component') || lower.includes('api') || lower.includes('fetch')) {
      return `I can help with that. I’ll turn your request into a practical starting point for "${topic}" and keep it focused on what you need.${entitySummary}`.trim();
    }

    if (intent === 'greeting') {
      return `Hi! I’m here and ready to help.${entitySummary}`.trim();
    }

    if (intent === 'question') {
      return `I can answer that. I’ll focus on the part of your request about "${topic}" and give you a concise explanation.${entitySummary}`.trim();
    }

    if (intent === 'command') {
      return `I’ll work through that for you. I’ll turn your request into a concrete next step and keep it practical.${entitySummary}`.trim();
    }

    if (sentiment === 'negative') {
      return `I’m sorry you’re dealing with that. I can help you work through it step by step.${entitySummary}`.trim();
    }

    return `Thanks for sharing that. I can help turn it into something useful, whether that’s an explanation, a small implementation, or a plan.${entitySummary}`.trim();
  }

  /**
   * Learn from training data
   */
  async learn(trainingData, labels) {
    if (!this.ml) {
      throw new Error('Machine Learning not enabled');
    }
    return await this.ml.train(trainingData, labels);
  }

  /**
   * Predict outputs for new inputs
   */
  async predict(input) {
    if (!this.ml) {
      throw new Error('Machine Learning not enabled');
    }
    return await this.ml.predict(input);
  }

  /**
   * Create and manage autonomous agents
   */
  createAgent(name, goals, capabilities = []) {
    const agent = new Agent(name, goals, capabilities, this);
    this.agents.push(agent);
    console.log(`✅ Agent "${name}" created with goals:`, goals);
    return agent;
  }

  /**
   * Execute all agents
   */
  async executeAgents(context) {
    const results = [];
    for (const agent of this.agents) {
      const result = await agent.execute(context);
      results.push({ agent: agent.name, result });
    }
    return results;
  }

  /**
   * Retrieve model information
   */
  getModelInfo() {
    return {
      engine: this.engine.getInfo(),
      nlp: this.nlp ? this.nlp.getInfo() : null,
      ml: this.ml ? this.ml.getInfo() : null,
      agents: this.agents.length,
      config: this.config
    };
  }
}

module.exports = PowerfulAI;
