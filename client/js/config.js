/**
 * SenseyFlow Centralized Configuration
 * @namespace SenseyFlow.Config
 * 
 * Central source of truth for application metadata and defaults.
 * Do not duplicate these values throughout the project.
 */
(function (global) {
    'use strict';

    var Config = {
        APP_NAME: 'SenseiFlow',
        APP_VERSION: '1.0.0',
        EXTENSION_ID: 'com.senseitubeai.senseasyflow',
        BRAND_NAME: 'SenseiTubeAI',
        YOUTUBE_URL: 'https://www.youtube.com/channel/UCRKBXr6yFA8D1mRJG_Uc1UA',
        MIN_AE_VERSION: '24.0',
        DEFAULT_THEME: 'dark',

        // Host communication constants
        HOST_TIMEOUT_MS: 15000,
        DEBUG_MODE: false
    };

    // Prevent modification of configuration constants
    if (Object.freeze) {
        Object.freeze(Config);
    }

    // Attach to namespace
    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Config = Config;
    global.SenseiFlow = global.SenseyFlow;

    // CommonJS compatibility for validation/testing scripts
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Config;
    }
})(typeof window !== 'undefined' ? window : this);
