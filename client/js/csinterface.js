/**
 * CSInterface - v11.0.0
 *
 * Adobe CEP Communication Interface
 * Provides communication between the HTML/JS panel and Adobe host applications.
 * Self-contained local copy - no external CDN dependency.
 */

var CSXSWindowType = {
    _PANEL: "Panel",
    _MODELESS: "Modeless",
    _MODAL_DIALOG: "ModalDialog"
};

var EvalScript_ErrMessage = "EvalScript error.";

function Version(major, minor, micro, special) {
    this.major = major;
    this.minor = minor;
    this.micro = micro;
    this.special = special;
}

function VersionBound(version, inclusive) {
    this.version = version;
    this.inclusive = inclusive;
}

function VersionRange(lowerBound, upperBound) {
    this.lowerBound = lowerBound;
    this.upperBound = upperBound;
}

function Runtime(name, versionRange) {
    this.name = name;
    this.versionRange = versionRange;
}

function Extension(id, name, mainPath, errorMessage, isAutoVisible, isPluginExtension) {
    this.id = id;
    this.name = name;
    this.mainPath = mainPath;
    this.errorMessage = errorMessage;
    this.isAutoVisible = isAutoVisible;
    this.isPluginExtension = isPluginExtension;
    this.defaultImagePath = "";
    this.basePath = "";
    this.disabled = false;
}

function CSEvent(type, scope, appId, extensionId) {
    this.type = type;
    this.scope = scope;
    this.appId = appId;
    this.extensionId = extensionId;
    this.data = "";
}

var SystemPath = {
    USER_DATA: "userData",
    COMMON_FILES: "commonFiles",
    MY_DOCUMENTS: "myDocuments",
    APPLICATION: "application",
    EXTENSION: "extension",
    HOST_APPLICATION: "hostApplication"
};

var ColorType = {
    RGB: "rgb",
    GRADIENT: "gradient"
};

function RGBColor(red, green, blue, alpha) {
    this.red = red;
    this.green = green;
    this.blue = blue;
    this.alpha = alpha;
}

function Direction(x, y) {
    this.x = x;
    this.y = y;
}

function GradientStop(offset, rgbColor) {
    this.offset = offset;
    this.rgbColor = rgbColor;
}

function GradientColor(type, direction, numStops, arrGradientStop) {
    this.type = type;
    this.direction = direction;
    this.numStops = numStops;
    this.arrGradientStop = arrGradientStop;
}

function UIColor(type, antialiasLevel, color) {
    this.type = type;
    this.antialiasLevel = antialiasLevel;
    this.color = color;
}

function AppSkinInfo(baseFontFamily, baseFontSize, appBarBackgroundColor, panelBackgroundColor, appBarBackgroundColorSRGB, panelBackgroundColorSRGB, systemHighlightColor) {
    this.baseFontFamily = baseFontFamily;
    this.baseFontSize = baseFontSize;
    this.appBarBackgroundColor = appBarBackgroundColor;
    this.panelBackgroundColor = panelBackgroundColor;
    this.appBarBackgroundColorSRGB = appBarBackgroundColorSRGB;
    this.panelBackgroundColorSRGB = panelBackgroundColorSRGB;
    this.systemHighlightColor = systemHighlightColor;
}

function HostEnvironment(appId, appVersion, appLocale, appUILocale, appIdVersion, isAppOnline, appSkinInfo) {
    this.appId = appId;
    this.appVersion = appVersion;
    this.appLocale = appLocale;
    this.appUILocale = appUILocale;
    this.appIdVersion = appIdVersion;
    this.isAppOnline = isAppOnline;
    this.appSkinInfo = appSkinInfo;
}

function HostCapabilities(extSysPath, disableFlashSupport, disableHTMLSupport) {
    this.EXT_SYS_PATH = extSysPath;
    this.DISABLE_FLASH_SUPPORT = disableFlashSupport;
    this.DISABLE_HTML_SUPPORT = disableHTMLSupport;
}

function ApiVersion(major, minor, micro) {
    this.major = major;
    this.minor = minor;
    this.micro = micro;
}

function MenuItemStatus(menuItemLabel, enabled, checked) {
    this.menuItemLabel = menuItemLabel;
    this.enabled = enabled;
    this.checked = checked;
}

function ContextMenuItemStatus(menuItemID, enabled, checked) {
    this.menuItemID = menuItemID;
    this.enabled = enabled;
    this.checked = checked;
}

/**
 * CSInterface constructor
 */
function CSInterface() {}

CSInterface.prototype.hostEnvironment = window.__adobe_cep__ ? JSON.parse(window.__adobe_cep__.getHostEnvironment()) : null;

CSInterface.prototype.getHostEnvironment = function () {
    this.hostEnvironment = window.__adobe_cep__ ? JSON.parse(window.__adobe_cep__.getHostEnvironment()) : null;
    return this.hostEnvironment;
};

CSInterface.prototype.closeExtension = function () {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.closeExtension();
    }
};

CSInterface.prototype.getSystemPath = function (pathType) {
    var path = decodeURI(window.__adobe_cep__ ? window.__adobe_cep__.getSystemPath(pathType) : "");
    var OSVersion = this.getOSInformation();
    if (OSVersion.indexOf("Windows") >= 0) {
        path = path.replace("file:///", "");
    } else if (OSVersion.indexOf("Mac") >= 0) {
        path = path.replace("file://", "");
    }
    return path;
};

CSInterface.prototype.evalScript = function (script, callback) {
    if (callback === null || callback === undefined) {
        callback = function (result) {};
    }
    if (window.__adobe_cep__) {
        window.__adobe_cep__.evalScript(script, callback);
    } else {
        callback(EvalScript_ErrMessage);
    }
};

CSInterface.prototype.getApplicationID = function () {
    var appId = this.hostEnvironment ? this.hostEnvironment.appId : "";
    return appId;
};

CSInterface.prototype.getHostCapabilities = function () {
    var hostCapabilities = window.__adobe_cep__ ? JSON.parse(window.__adobe_cep__.getHostCapabilities()) : null;
    return hostCapabilities;
};

CSInterface.prototype.dispatchEvent = function (event) {
    if (typeof event.data === "object") {
        event.data = JSON.stringify(event.data);
    }
    if (window.__adobe_cep__) {
        window.__adobe_cep__.dispatchEvent(event);
    }
};

CSInterface.prototype.addEventListener = function (type, listener, obj) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.addEventListener(type, listener, obj);
    }
};

CSInterface.prototype.removeEventListener = function (type, listener, obj) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.removeEventListener(type, listener, obj);
    }
};

CSInterface.prototype.requestOpenExtension = function (extensionId, params) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.requestOpenExtension(extensionId, params);
    }
};

CSInterface.prototype.getExtensions = function (extensionIds) {
    var extensionIdsStr = JSON.stringify(extensionIds);
    var extensionsStr = window.__adobe_cep__ ? window.__adobe_cep__.getExtensions(extensionIdsStr) : "[]";
    var extensions = JSON.parse(extensionsStr);
    return extensions;
};

CSInterface.prototype.getNetworkPreferences = function () {
    var networkPreferences = window.__adobe_cep__ ? JSON.parse(window.__adobe_cep__.getNetworkPreferences()) : null;
    return networkPreferences;
};

CSInterface.prototype.initResourceBundle = function () {
    var resourceBundle = window.__adobe_cep__ ? JSON.parse(window.__adobe_cep__.initResourceBundle()) : null;
    var resString = window.__adobe_cep__ ? window.__adobe_cep__.dumpInstallationInfo() : "";
    var res = JSON.parse(resString);
    var loc = res ? res.locale : "";
    if (resourceBundle) {
        resourceBundle.currentLocale = loc;
    }
    return resourceBundle;
};

CSInterface.prototype.dumpInstallationInfo = function () {
    var installationInfo = window.__adobe_cep__ ? window.__adobe_cep__.dumpInstallationInfo() : "";
    return installationInfo;
};

CSInterface.prototype.getOSInformation = function () {
    var userAgent = navigator.userAgent;
    if (navigator.platform.indexOf("Win") > -1) {
        var winVer = "Windows";
        if (userAgent.indexOf("Windows NT 10.0") > -1) {
            winVer = "Windows 10 / Windows 11";
        } else if (userAgent.indexOf("Windows NT 6.3") > -1) {
            winVer = "Windows 8.1";
        } else if (userAgent.indexOf("Windows NT 6.1") > -1) {
            winVer = "Windows 7";
        }
        return winVer;
    } else if (navigator.platform.indexOf("Mac") > -1) {
        return "Mac OS";
    }
    return "Unknown";
};

CSInterface.prototype.openURLInDefaultBrowser = function (url) {
    if (window.cep && window.cep.util) {
        window.cep.util.openURLInDefaultBrowser(url);
    } else if (window.__adobe_cep__) {
        window.__adobe_cep__.invokeSync("openURLInDefaultBrowser", url);
    } else {
        window.open(url, "_blank");
    }
};

CSInterface.prototype.setContextMenu = function (menu, callback) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.setContextMenu(menu, callback);
    }
};

CSInterface.prototype.updateContextMenuItem = function (menuItemID, enabled, checked) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.updateContextMenuItem(menuItemID, enabled, checked);
    }
};

CSInterface.prototype.setMenu = function (menu, callback) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.setMenu(menu, callback);
    }
};

CSInterface.prototype.updateMenuItem = function (menuItemID, enabled, checked) {
    if (window.__adobe_cep__) {
        window.__adobe_cep__.updateMenuItem(menuItemID, enabled, checked);
    }
};

// CommonJS compatibility
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CSInterface: CSInterface,
        CSEvent: CSEvent,
        SystemPath: SystemPath,
        CSXSWindowType: CSXSWindowType,
        RGBColor: RGBColor
    };
}
