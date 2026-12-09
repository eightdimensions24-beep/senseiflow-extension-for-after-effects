/**
 * SenseyFlow Core Spatial Math Engine
 * @namespace SenseyFlowHost.Core.Spatial
 * 
 * Reusable, high-precision mathematical spatial layout and proximity engine.
 * Supports: Linear, Grid, Circle, Arc, Spiral, Helix, Cylinder, Sphere, 2D/3D Carousel.
 * Standardizes coordinate systems, falloff curves, orientation modes, and centering logic.
 * ES3 (After Effects ExtendScript) & ES6 / CommonJS (Node.js) compatible.
 */

(function (global) {
    'use strict';

    var DEG_TO_RAD = Math.PI / 180;
    var RAD_TO_DEG = 180 / Math.PI;

    var Spatial = {
        DEG_TO_RAD: DEG_TO_RAD,
        RAD_TO_DEG: RAD_TO_DEG,

        /**
         * Clamp a value between min and max
         * @param {number} val 
         * @param {number} min 
         * @param {number} max 
         * @returns {number}
         */
        clamp: function (val, min, max) {
            if (val < min) return min;
            if (val > max) return max;
            return val;
        },

        /**
         * Calculate 2D Euclidean distance
         * @param {Array<number>} p1 [x, y]
         * @param {Array<number>} p2 [x, y]
         * @returns {number}
         */
        dist2D: function (p1, p2) {
            var dx = (p1[0] || 0) - (p2[0] || 0);
            var dy = (p1[1] || 0) - (p2[1] || 0);
            return Math.sqrt(dx * dx + dy * dy);
        },

        /**
         * Calculate 3D Euclidean distance
         * @param {Array<number>} p1 [x, y, z]
         * @param {Array<number>} p2 [x, y, z]
         * @returns {number}
         */
        dist3D: function (p1, p2) {
            var dx = (p1[0] || 0) - (p2[0] || 0);
            var dy = (p1[1] || 0) - (p2[1] || 0);
            var dz = (p1[2] || 0) - (p2[2] || 0);
            return Math.sqrt(dx * dx + dy * dy + dz * dz);
        },

        /**
         * Normalize a 2D or 3D vector
         * @param {Array<number>} v [x, y, (z)]
         * @returns {Array<number>} Unit vector
         */
        normalize: function (v) {
            var is3D = v.length > 2;
            var len = is3D
                ? Math.sqrt(v[0] * v[0] + v[1] * v[1] + (v[2] || 0) * (v[2] || 0))
                : Math.sqrt(v[0] * v[0] + v[1] * v[1]);
            if (len < 1e-6) {
                return is3D ? [0, 0, 0] : [0, 0];
            }
            return is3D
                ? [v[0] / len, v[1] / len, (v[2] || 0) / len]
                : [v[0] / len, v[1] / len];
        },

        // =========================================================================
        // FALLOFF CURVES
        // =========================================================================

        /**
         * Evaluate a standardized falloff curve.
         * Input t represents normalized proximity:
         * t = 1 at center (distance = 0)
         * t = 0 at boundary (distance = radius)
         * Unless reversed, where t = 0 at center, 1 at boundary.
         * 
         * Supported types: 'linear', 'smooth', 'easeIn', 'easeOut', 'exponential'.
         * @param {string} type Falloff type
         * @param {number} t Normalized factor (0 to 1)
         * @param {number} [param] Optional parameter (e.g. exponent)
         * @returns {number} Influence factor clamped to [0, 1]
         */
        evaluateFalloff: function (type, t, param) {
            t = this.clamp(t, 0, 1);
            var curve = String(type || 'smooth').toLowerCase();

            switch (curve) {
                case 'linear':
                    return t;

                case 'smooth':
                case 'smoothstep':
                    // Hermite smoothstep: 3t^2 - 2t^3
                    return t * t * (3 - 2 * t);

                case 'easein':
                case 'quadin':
                    // Quadratic ease in: t^2
                    return t * t;

                case 'easeout':
                case 'quadout':
                    // Quadratic ease out: 1 - (1 - t)^2 = 2t - t^2
                    return t * (2 - t);

                case 'exponential':
                case 'expo':
                    // Power curve: t^k where default k = 2.0
                    var k = (typeof param === 'number' && param > 0) ? param : 2.0;
                    return Math.pow(t, k);

                default:
                    return t * t * (3 - 2 * t);
            }
        },

        /**
         * Calculate proximity influence given distance, radius, falloff type, and react amount.
         * @param {number} distance Actual Euclidean distance
         * @param {number} radius Maximum effect radius (> 0)
         * @param {string} [falloffType='smooth'] Falloff curve type
         * @param {number} [reactAmount=100] Percentage 0-100
         * @param {boolean} [reverse=false] Invert influence (0 at center -> 1 at boundary)
         * @param {number} [falloffParam] Curve parameter
         * @returns {number} Influence between 0.0 and (reactAmount / 100)
         */
        calculateInfluence: function (distance, radius, falloffType, reactAmount, reverse, falloffParam) {
            if (radius <= 0) return 0;
            var normDist = this.clamp(distance / radius, 0, 1);
            var prox = reverse ? normDist : (1 - normDist);
            var curve = this.evaluateFalloff(falloffType, prox, falloffParam);
            var maxAmt = (typeof reactAmount === 'number' && !isNaN(reactAmount)) ? (reactAmount / 100) : 1.0;
            return curve * maxAmt;
        },

        // =========================================================================
        // GEOMETRIC DISTRIBUTION MATHEMATICS
        // =========================================================================

        /**
         * Calculate 2D or 3D Circle coordinates for layer index i out of N layers.
         * Symmetrically and equidistantly distributes N items over 360 degrees.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} radius Radius in pixels
         * @param {number} [angleOffset=0] In degrees
         * @param {string} [axis='Z'] 'Z' (XY plane), 'Y' (XZ plane), 'X' (YZ plane)
         * @param {boolean} [reverse=false] Reverse indexing order
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getCirclePoint: function (i, N, radius, angleOffset, axis, reverse) {
            N = Math.max(1, Math.round(N));
            radius = (typeof radius === 'number' && !isNaN(radius)) ? Math.abs(radius) : 400;
            angleOffset = (typeof angleOffset === 'number' && !isNaN(angleOffset)) ? angleOffset : 0;
            axis = String(axis || 'Z').toUpperCase();

            var logicalIndex = reverse ? (N - 1 - i) : i;
            var angleStep = N > 1 ? (360 / N) : 0;
            var angleDeg = (angleOffset + logicalIndex * angleStep) % 360;
            var rad = angleDeg * DEG_TO_RAD;

            var cosA = Math.cos(rad);
            var sinA = Math.sin(rad);

            var x = 0, y = 0, z = 0;
            if (axis === 'Y') {
                // Horizontal ring in XZ plane
                x = radius * sinA;
                y = 0;
                z = radius * cosA;
            } else if (axis === 'X') {
                // Vertical ring in YZ plane
                x = 0;
                y = radius * sinA;
                z = radius * cosA;
            } else {
                // Standard 2D/3D ring in XY plane (Z-axis)
                x = radius * cosA;
                y = radius * sinA;
                z = 0;
            }

            return { x: x, y: y, z: z, angleDeg: angleDeg };
        },

        /**
         * Calculate true Arc coordinates for layer index i out of N layers.
         * First layer (i=0) aligns with startAngle; last layer (i=N-1) aligns with endAngle.
         * Symmetrically redistributes layers if N changes.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} radius Radius in pixels
         * @param {number} startAngle Start angle in degrees
         * @param {number} endAngle End angle in degrees
         * @param {number} [angleOffset=0] Angular offset in degrees
         * @param {string} [axis='Z'] 'Z' | 'Y' | 'X'
         * @param {boolean} [reverse=false] Reverse ordering
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getArcPoint: function (i, N, radius, startAngle, endAngle, angleOffset, axis, reverse) {
            N = Math.max(1, Math.round(N));
            radius = (typeof radius === 'number' && !isNaN(radius)) ? Math.abs(radius) : 500;
            startAngle = typeof startAngle === 'number' ? startAngle : 0;
            endAngle = typeof endAngle === 'number' ? endAngle : 180;
            angleOffset = typeof angleOffset === 'number' ? angleOffset : 0;
            axis = String(axis || 'Z').toUpperCase();

            var logicalIndex = reverse ? (N - 1 - i) : i;
            var frac = (N > 1) ? (logicalIndex / (N - 1)) : 0.5;
            var angleDeg = startAngle + frac * (endAngle - startAngle) + angleOffset;
            var rad = angleDeg * DEG_TO_RAD;

            var cosA = Math.cos(rad);
            var sinA = Math.sin(rad);

            var x = 0, y = 0, z = 0;
            if (axis === 'Y') {
                x = radius * sinA;
                y = 0;
                z = radius * cosA;
            } else if (axis === 'X') {
                x = 0;
                y = radius * sinA;
                z = radius * cosA;
            } else {
                x = radius * cosA;
                y = radius * sinA;
                z = 0;
            }

            return { x: x, y: y, z: z, angleDeg: angleDeg };
        },

        /**
         * Calculate Archimedean Spiral coordinates for layer index i out of N layers.
         * Radius grows continuously from startRadius to endRadius over the configured turns.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} startRadius Starting radius
         * @param {number} endRadius Ending radius
         * @param {number} [turns=2] Total revolutions
         * @param {number} [direction=1] +1 clockwise, -1 counter-clockwise
         * @param {number} [angleOffset=0] Angular offset in degrees
         * @param {number} [depthSpread=0] Depth variation along axis
         * @param {string} [axis='Z'] 'Z' | 'Y' | 'X'
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number, angleDeg: number, currentRadius: number}}
         */
        getSpiralPoint: function (i, N, startRadius, endRadius, turns, direction, angleOffset, depthSpread, axis, reverse) {
            N = Math.max(1, Math.round(N));
            startRadius = typeof startRadius === 'number' ? Math.abs(startRadius) : 100;
            endRadius = typeof endRadius === 'number' ? Math.abs(endRadius) : 600;
            turns = typeof turns === 'number' && turns > 0 ? turns : 2;
            direction = (direction === -1 || direction === 'ccw') ? -1 : 1;
            angleOffset = typeof angleOffset === 'number' ? angleOffset : 0;
            depthSpread = typeof depthSpread === 'number' ? depthSpread : 0;
            axis = String(axis || 'Z').toUpperCase();

            var logicalIndex = reverse ? (N - 1 - i) : i;
            var frac = (N > 1) ? (logicalIndex / (N - 1)) : 0;
            var currentRadius = startRadius + frac * (endRadius - startRadius);
            var angleDeg = angleOffset + direction * frac * turns * 360;
            if (Math.abs(angleDeg) < 1e-10) angleDeg = 0;
            var rad = angleDeg * DEG_TO_RAD;

            var depth = (frac - 0.5) * depthSpread;
            var cosA = Math.cos(rad);
            var sinA = Math.sin(rad);

            var x = 0, y = 0, z = 0;
            if (axis === 'Y') {
                x = currentRadius * sinA;
                y = depth;
                z = currentRadius * cosA;
            } else if (axis === 'X') {
                x = depth;
                y = currentRadius * sinA;
                z = currentRadius * cosA;
            } else {
                x = currentRadius * cosA;
                y = currentRadius * sinA;
                z = depth;
            }

            return {
                x: x,
                y: y,
                z: z,
                angleDeg: angleDeg,
                currentRadius: currentRadius
            };
        },

        /**
         * Calculate true 3D Cylinder coordinates for layer index i out of N layers.
         * Genuinely 3D; supports vertical, horizontal, or depth axes.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} radius Cylinder radius in pixels
         * @param {number} heightSpread Total height or vertical spread
         * @param {number} [turns=1] Number of turns around cylinder
         * @param {number} [angleOffset=0] Angular offset in degrees
         * @param {string} [axis='Y'] Cylinder longitudinal axis ('Y' for vertical, 'X', 'Z')
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getCylinderPoint: function (i, N, radius, heightSpread, turns, angleOffset, axis, reverse) {
            N = Math.max(1, Math.round(N));
            radius = typeof radius === 'number' ? Math.abs(radius) : 500;
            heightSpread = typeof heightSpread === 'number' ? heightSpread : 400;
            turns = typeof turns === 'number' && turns > 0 ? turns : 1;
            angleOffset = typeof angleOffset === 'number' ? angleOffset : 0;
            axis = String(axis || 'Y').toUpperCase();

            var logicalIndex = reverse ? (N - 1 - i) : i;
            var frac = (N > 1) ? (logicalIndex / (N - 1)) : 0.5;
            var angleDeg = angleOffset + (logicalIndex * (360 * turns / N)) % 360;
            var rad = angleDeg * DEG_TO_RAD;

            var longOffset = (frac - 0.5) * heightSpread;
            var cosA = Math.cos(rad);
            var sinA = Math.sin(rad);

            var x = 0, y = 0, z = 0;
            if (axis === 'Y') {
                // Vertical cylinder: height along Y, circular ring in XZ
                x = radius * sinA;
                y = longOffset;
                z = radius * cosA;
            } else if (axis === 'X') {
                // Horizontal cylinder: length along X, circular ring in YZ
                x = longOffset;
                y = radius * sinA;
                z = radius * cosA;
            } else {
                // Depth cylinder: length along Z, circular ring in XY
                x = radius * cosA;
                y = radius * sinA;
                z = longOffset;
            }

            return { x: x, y: y, z: z, angleDeg: angleDeg };
        },

        /**
         * Calculate uniform Fibonacci Sphere coordinates for index i out of N layers.
         * Eliminates polar clustering and ensures equal surface area per layer.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} radius Sphere radius
         * @param {number} [rotationDeg=0] Rotation around Y axis
         * @returns {{x: number, y: number, z: number}}
         */
        getSpherePoint: function (i, N, radius, rotationDeg) {
            N = Math.max(1, Math.round(N));
            radius = typeof radius === 'number' ? Math.abs(radius) : 500;
            rotationDeg = typeof rotationDeg === 'number' ? rotationDeg : 0;

            if (N === 1) {
                return { x: 0, y: 0, z: 0 };
            }

            // Golden angle: pi * (3 - sqrt(5)) radians ~= 137.5077 degrees
            var goldenAngle = Math.PI * (3 - Math.sqrt(5));
            var yNorm = 1 - (2 * i + 1) / N; // Goes from ~+1 to ~-1
            var rSlice = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));

            var theta = i * goldenAngle + (rotationDeg * DEG_TO_RAD);

            var x = radius * Math.cos(theta) * rSlice;
            var y = radius * yNorm;
            var z = radius * Math.sin(theta) * rSlice;

            return { x: x, y: y, z: z };
        },

        /**
         * Calculate 2D Grid coordinates for layer index i out of N layers.
         * Correctly centers rows and columns; gracefully handles uneven counts and 1x1, 1xN, Nx1.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} cols Number of columns (<= 0 calculates square root)
         * @param {number} spacingX Horizontal spacing in pixels
         * @param {number} spacingY Vertical spacing in pixels
         * @param {boolean} [reverse=false]
         * @returns {{col: number, row: number, cols: number, rows: number, x: number, y: number}}
         */
        getGridPoint: function (i, N, cols, spacingX, spacingY, reverse) {
            N = Math.max(1, Math.round(N));
            cols = (typeof cols === 'number' && cols > 0) ? Math.min(N, Math.floor(cols)) : Math.ceil(Math.sqrt(N));
            cols = Math.max(1, cols);
            var rows = Math.ceil(N / cols);
            spacingX = (typeof spacingX === 'number' && !isNaN(spacingX)) ? spacingX : 150;
            spacingY = (typeof spacingY === 'number' && !isNaN(spacingY)) ? spacingY : spacingX;

            var logicalIndex = reverse ? (N - 1 - i) : i;
            var col = logicalIndex % cols;
            var row = Math.floor(logicalIndex / cols);

            var x = (col - (cols - 1) / 2) * spacingX;
            var y = (row - (rows - 1) / 2) * spacingY;

            return {
                col: col,
                row: row,
                cols: cols,
                rows: rows,
                x: x,
                y: y
            };
        },

        /**
         * Calculate 2D Carousel Linear position
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} spacing Spacing in pixels
         * @param {number} progress Slider progress percentage
         * @param {boolean} isVertical
         * @returns {{x: number, y: number}}
         */
        get2DCarouselLinearPoint: function (i, N, spacing, progress, isVertical) {
            N = Math.max(1, Math.round(N));
            spacing = (typeof spacing === 'number' && spacing > 0) ? spacing : 120;
            progress = (typeof progress === 'number') ? progress : 0;

            var baseOffset = (i - (N - 1) / 2) * spacing;
            var cycleOffset = (progress / 100) * (N * spacing);
            var offset = baseOffset + cycleOffset;

            return {
                x: isVertical ? 0 : offset,
                y: isVertical ? offset : 0
            };
        },

        /**
         * Calculate true 3D Helix coordinates for layer index i out of N layers.
         * Cylindrical 3D spiral with both angular rotation and longitudinal progression.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} radius Radius in pixels
         * @param {number} heightSpread Total height/spread along axis
         * @param {number} [turns=2] Revolutions
         * @param {number} [direction=1] +1 CW, -1 CCW
         * @param {number} [angleOffset=0] Angular offset in degrees
         * @param {string} [axis='Y'] 'Y' | 'X' | 'Z'
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getHelixPoint: function (i, N, radius, heightSpread, turns, direction, angleOffset, axis, reverse) {
            N = Math.max(1, Math.round(N));
            radius = typeof radius === 'number' ? Math.abs(radius) : 500;
            heightSpread = typeof heightSpread === 'number' ? heightSpread : 400;
            turns = typeof turns === 'number' && turns > 0 ? turns : 2;
            direction = (direction === -1 || direction === 'ccw') ? -1 : 1;
            angleOffset = typeof angleOffset === 'number' ? angleOffset : 0;
            axis = String(axis || 'Y').toUpperCase();

            var logicalIndex = reverse ? (N - 1 - i) : i;
            var frac = (N > 1) ? (logicalIndex / (N - 1)) : 0.5;
            var angleDeg = angleOffset + direction * frac * turns * 360;
            if (Math.abs(angleDeg) < 1e-10) angleDeg = 0;
            var rad = angleDeg * DEG_TO_RAD;

            var longOffset = (frac - 0.5) * heightSpread;
            var cosA = Math.cos(rad);
            var sinA = Math.sin(rad);

            var x = 0, y = 0, z = 0;
            if (axis === 'Y') {
                x = radius * sinA;
                y = longOffset;
                z = radius * cosA;
            } else if (axis === 'X') {
                x = longOffset;
                y = radius * sinA;
                z = radius * cosA;
            } else {
                x = radius * cosA;
                y = radius * sinA;
                z = longOffset;
            }

            return { x: x, y: y, z: z, angleDeg: angleDeg };
        },

        /**
         * Calculate Linear coordinates along X, Y, or Z axis
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} spacing Spacing in pixels
         * @param {string} [axis='X'] 'X' | 'Y' | 'Z'
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number}}
         */
        getLinearPoint: function (i, N, spacing, axis, reverse) {
            N = Math.max(1, Math.round(N));
            spacing = typeof spacing === 'number' ? spacing : 150;
            axis = String(axis || 'X').toUpperCase();
            var logicalIndex = reverse ? (N - 1 - i) : i;
            var offset = (logicalIndex - (N - 1) / 2) * spacing;
            if (axis === 'Y') {
                return { x: 0, y: offset, z: 0 };
            } else if (axis === 'Z') {
                return { x: 0, y: 0, z: offset };
            } else {
                return { x: offset, y: 0, z: 0 };
            }
        },

        /**
         * Calculate Square coordinates along its 4-sided perimeter.
         * Spacing is mathematically balanced around the perimeter.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} size Side length of the square
         * @param {number} [offset=0] Offset along the perimeter
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getSquarePoint: function (i, N, size, offset, reverse) {
            N = Math.max(1, Math.round(N));
            size = (typeof size === 'number' && !isNaN(size)) ? Math.abs(size) : 500;
            offset = typeof offset === 'number' ? offset : 0;
            var perimeter = 4 * size;
            var logicalIndex = reverse ? (N - 1 - i) : i;
            var d = ((logicalIndex / N) * perimeter + offset) % perimeter;
            if (d < 0) d += perimeter;

            var half = size / 2;
            var x = 0, y = 0, angleDeg = 0;

            if (d < size) {
                // Top edge: moving Left to Right
                x = -half + d;
                y = -half;
                angleDeg = 0;
            } else if (d < 2 * size) {
                // Right edge: moving Top to Bottom
                x = half;
                y = -half + (d - size);
                angleDeg = 90;
            } else if (d < 3 * size) {
                // Bottom edge: moving Right to Left
                x = half - (d - 2 * size);
                y = half;
                angleDeg = 180;
            } else {
                // Left edge: moving Bottom to Top
                x = -half;
                y = half - (d - 3 * size);
                angleDeg = 270;
            }

            return { x: x, y: y, z: 0, angleDeg: angleDeg };
        },

        /**
         * Calculate Rectangle coordinates along its 4-sided perimeter.
         * Independent Width and Height with balanced perimeter distribution.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} width Width of the rectangle
         * @param {number} height Height of the rectangle
         * @param {number} [offset=0] Offset along the perimeter
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getRectanglePoint: function (i, N, width, height, offset, reverse) {
            N = Math.max(1, Math.round(N));
            width = (typeof width === 'number' && !isNaN(width)) ? Math.abs(width) : 600;
            height = (typeof height === 'number' && !isNaN(height)) ? Math.abs(height) : 400;
            offset = typeof offset === 'number' ? offset : 0;
            var perimeter = 2 * (width + height);
            var logicalIndex = reverse ? (N - 1 - i) : i;
            var d = ((logicalIndex / N) * perimeter + offset) % perimeter;
            if (d < 0) d += perimeter;

            var halfW = width / 2;
            var halfH = height / 2;
            var x = 0, y = 0, angleDeg = 0;

            if (d < width) {
                // Top edge
                x = -halfW + d;
                y = -halfH;
                angleDeg = 0;
            } else if (d < width + height) {
                // Right edge
                x = halfW;
                y = -halfH + (d - width);
                angleDeg = 90;
            } else if (d < 2 * width + height) {
                // Bottom edge
                x = halfW - (d - (width + height));
                y = halfH;
                angleDeg = 180;
            } else {
                // Left edge
                x = -halfW;
                y = halfH - (d - (2 * width + height));
                angleDeg = 270;
            }

            return { x: x, y: y, z: 0, angleDeg: angleDeg };
        },

        /**
         * Calculate Ellipse coordinates with independent X and Y radii.
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count (>= 1)
         * @param {number} radiusX Horizontal radius
         * @param {number} radiusY Vertical radius
         * @param {number} [angleOffset=0] Angular offset in degrees
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number, angleDeg: number}}
         */
        getEllipsePoint: function (i, N, radiusX, radiusY, angleOffset, reverse) {
            N = Math.max(1, Math.round(N));
            radiusX = (typeof radiusX === 'number' && !isNaN(radiusX)) ? Math.abs(radiusX) : 500;
            radiusY = (typeof radiusY === 'number' && !isNaN(radiusY)) ? Math.abs(radiusY) : 300;
            angleOffset = typeof angleOffset === 'number' ? angleOffset : 0;
            var logicalIndex = reverse ? (N - 1 - i) : i;
            var angleStep = N > 1 ? (360 / N) : 0;
            var angleDeg = (angleOffset + logicalIndex * angleStep) % 360;
            var rad = angleDeg * DEG_TO_RAD;

            return {
                x: radiusX * Math.cos(rad),
                y: radiusY * Math.sin(rad),
                z: 0,
                angleDeg: angleDeg
            };
        },

        /**
         * Calculate Line coordinates centered around controller
         * @param {number} i Index [0..N-1]
         * @param {number} N Total layer count
         * @param {number} spacing Spacing in pixels
         * @param {boolean} [isVertical=false] Horizontal vs Vertical
         * @param {boolean} [reverse=false]
         * @returns {{x: number, y: number, z: number}}
         */
        getLinePoint: function (i, N, spacing, isVertical, reverse) {
            N = Math.max(1, Math.round(N));
            spacing = (typeof spacing === 'number' && !isNaN(spacing)) ? spacing : 150;
            var logicalIndex = reverse ? (N - 1 - i) : i;
            var offset = (logicalIndex - (N - 1) / 2) * spacing;
            return {
                x: isVertical ? 0 : offset,
                y: isVertical ? offset : 0,
                z: 0
            };
        },

        /**
         * Unified Layout Dispatcher: calculates predictable 2D/3D coordinates for any layout type.
         * Types: 'circle', 'arc', 'cylinder', 'spiral', 'helix', 'sphere', 'grid', 'linear', 'square', 'rectangle', 'line', 'ellipse', 'carousel2d', 'carousel3d'.
         * @param {string} type 
         * @param {number} i Layer index
         * @param {number} N Total layer count
         * @param {Object} options Configuration options
         * @returns {{x: number, y: number, z: number, angleDeg?: number}}
         */
        calculateLayoutPoint: function (type, i, N, options) {
            options = options || {};
            type = String(type || 'circle').toLowerCase();

            switch (type) {
                case 'circle':
                    return this.getCirclePoint(i, N, options.radius, options.angleOffset || options.offset, options.axis || 'Z', options.reverse);
                case 'square':
                    return this.getSquarePoint(i, N, options.size || options.radius * 1.5 || 500, options.offset || 0, options.reverse);
                case 'rectangle':
                    return this.getRectanglePoint(i, N, options.width || (options.radius ? options.radius * 2 : 600), options.height || (options.radius ? options.radius * 1.2 : 400), options.offset || 0, options.reverse);
                case 'line':
                    return this.getLinePoint(i, N, options.spacing || 150, options.isVertical || options.axis === 'vertical' || options.axis === 'Y', options.reverse);
                case 'ellipse':
                    return this.getEllipsePoint(i, N, options.radiusX || options.radius || 500, options.radiusY || (options.radius ? options.radius * 0.6 : 300), options.angleOffset || options.offset, options.reverse);
                case 'arc':
                    return this.getArcPoint(i, N, options.radius, options.startAngle, options.endAngle, options.angleOffset || options.offset, options.axis || 'Z', options.reverse);
                case 'cylinder':
                    return this.getCylinderPoint(i, N, options.radius, options.heightSpread, options.turns, options.angleOffset || options.offset, options.axis || 'Y', options.reverse);
                case 'spiral':
                    return this.getSpiralPoint(i, N, options.startRadius, options.endRadius || options.radius, options.turns, options.direction, options.angleOffset || options.offset, options.depthSpread, options.axis || 'Z', options.reverse);
                case 'helix':
                    return this.getHelixPoint(i, N, options.radius, options.heightSpread, options.turns, options.direction, options.angleOffset || options.offset, options.axis || 'Y', options.reverse);
                case 'sphere':
                    return this.getSpherePoint(i, N, options.radius, options.rotation || options.rotationDeg);
                case 'grid':
                    return this.getGridPoint(i, N, options.columns || options.cols, options.spacingX || options.spacing, options.spacingY || options.spacing, options.reverse);
                case 'linear':
                    return this.getLinearPoint(i, N, options.spacing, options.axis, options.reverse);
                case 'carousel2d':
                    return this.get2DCarouselLinearPoint(i, N, options.spacing, options.progress, options.isVertical || options.axis === 'vertical' || options.axis === 'Y');
                case 'carousel3d':
                    return this.getCirclePoint(i, N, options.radius, (options.angleOffset || options.offset || 0) + (options.progress ? (options.progress / 100) * 360 : 0), options.axis || 'Y', options.reverse);
                default:
                    return this.getCirclePoint(i, N, options.radius, options.angleOffset, options.axis, options.reverse);
            }
        },

        // =========================================================================
        // ORIENTATION COMPUTATION
        // =========================================================================

        /**
         * Calculate 3D orientation angles (Yaw, Pitch, Roll) required to face a target point.
         * Respects After Effects coordinate conventions:
         * X points Right, Y points Down, Z points Forward/Depth.
         * @param {Array<number>} sourcePos [x, y, z] Source coordinates
         * @param {Array<number>} targetPos [x, y, z] Center / Target coordinates
         * @returns {{yaw: number, pitch: number, roll: number, euler: Array<number>}}
         */
        calculateLookAtOrientation: function (sourcePos, targetPos) {
            var dx = (targetPos[0] || 0) - (sourcePos[0] || 0);
            var dy = (targetPos[1] || 0) - (sourcePos[1] || 0);
            var dz = (targetPos[2] || 0) - (sourcePos[2] || 0);

            var distXZ = Math.sqrt(dx * dx + dz * dz);
            var yaw = Math.atan2(dx, dz) * RAD_TO_DEG;
            var pitch = -Math.atan2(dy, distXZ) * RAD_TO_DEG;
            var roll = 0;

            return {
                yaw: yaw,
                pitch: pitch,
                roll: roll,
                euler: [pitch, yaw, roll]
            };
        },

        /**
         * Calculate 2D angle (in degrees) to face a target point.
         * @param {Array<number>} sourcePos [x, y]
         * @param {Array<number>} targetPos [x, y]
         * @returns {number} Angle in degrees
         */
        calculate2DFaceAngle: function (sourcePos, targetPos) {
            var dx = (targetPos[0] || 0) - (sourcePos[0] || 0);
            var dy = (targetPos[1] || 0) - (sourcePos[1] || 0);
            return Math.atan2(dy, dx) * RAD_TO_DEG;
        },

        /**
         * Calculate tangential rotation for radial movement.
         * @param {number} radialAngleDeg Angle of position on circle in degrees
         * @param {boolean} [invert=false]
         * @returns {number}
         */
        calculateTangentAngle: function (radialAngleDeg, invert) {
            return (radialAngleDeg + (invert ? -90 : 90)) % 360;
        },

        /**
         * Calculate orientation angles for a layer based on selected mode.
         * Modes: 'none', 'facecenter', 'tangent', 'followrotation', 'manual'.
         * @param {string} mode Orientation mode
         * @param {Array<number>} layerPos [x, y, (z)]
         * @param {Array<number>} centerPos [cx, cy, (cz)]
         * @param {string} [axis='Z'] Axis of arrangement ('Z', 'Y', 'X')
         * @param {number} [currentAngleDeg=0] Current radial/angular position in degrees
         * @param {boolean} [is3D=false]
         * @returns {{mode: string, rotationX: number, rotationY: number, rotationZ: number, orientation: Array<number>}}
         */
        calculateOrientation: function (mode, layerPos, centerPos, axis, currentAngleDeg, is3D) {
            mode = String(mode || 'none').toLowerCase();
            axis = String(axis || (is3D ? 'Y' : 'Z')).toUpperCase();
            currentAngleDeg = (typeof currentAngleDeg === 'number' && !isNaN(currentAngleDeg)) ? currentAngleDeg : 0;
            centerPos = centerPos || (is3D ? [0, 0, 0] : [0, 0]);
            layerPos = layerPos || (is3D ? [0, 0, 0] : [0, 0]);

            var res = {
                mode: mode,
                rotationX: 0,
                rotationY: 0,
                rotationZ: 0,
                orientation: [0, 0, 0]
            };

            if (mode === 'none' || mode === 'manual') {
                return res;
            }

            if (mode === 'facecenter') {
                if (is3D) {
                    if (axis === 'Y') {
                        // Facing central Y-axis (XZ plane): vector from layer to axis center at same Y
                        var dx = centerPos[0] - layerPos[0];
                        var dz = (centerPos[2] || 0) - (layerPos[2] || 0);
                        res.rotationY = Math.atan2(dx, dz) * RAD_TO_DEG;
                    } else if (axis === 'X') {
                        // Facing central X-axis (YZ plane)
                        var dy = centerPos[1] - layerPos[1];
                        var dzX = (centerPos[2] || 0) - (layerPos[2] || 0);
                        res.rotationX = -Math.atan2(dy, dzX) * RAD_TO_DEG;
                    } else {
                        // Z-axis ring (XY plane in 3D or 2D)
                        var dyZ = centerPos[1] - layerPos[1];
                        var dxZ = centerPos[0] - layerPos[0];
                        res.rotationZ = Math.atan2(dyZ, dxZ) * RAD_TO_DEG;
                    }
                } else {
                    // 2D planar
                    var dy2 = centerPos[1] - layerPos[1];
                    var dx2 = centerPos[0] - layerPos[0];
                    res.rotationZ = Math.atan2(dy2, dx2) * RAD_TO_DEG;
                }
            } else if (mode === 'tangent') {
                var tangAngle = (currentAngleDeg + 90) % 360;
                if (is3D) {
                    if (axis === 'Y') res.rotationY = tangAngle;
                    else if (axis === 'X') res.rotationX = tangAngle;
                    else res.rotationZ = tangAngle;
                } else {
                    res.rotationZ = tangAngle;
                }
            } else if (mode === 'followrotation') {
                if (is3D) {
                    if (axis === 'Y') res.rotationY = currentAngleDeg;
                    else if (axis === 'X') res.rotationX = currentAngleDeg;
                    else res.rotationZ = currentAngleDeg;
                } else {
                    res.rotationZ = currentAngleDeg;
                }
            }

            return res;
        },

        // =========================================================================
        // CENTERING & BOUNDS MATHEMATICS
        // =========================================================================

        /**
         * Compute visual center of layers based on centerMode.
         * Supports: 'comp', 'selection', 'controller', 'custom'.
         * @param {CompItem} comp
         * @param {Array<Layer>} layers
         * @param {boolean} is3D
         * @param {Object} [params]
         * @returns {Array<number>} [x, y] or [x, y, z]
         */
        computeVisualCenter: function (comp, layers, is3D, params) {
            params = params || {};
            var mode = String(params.centerMode || params.center || 'selection').toLowerCase();

            // 1. Composition Center
            if (mode === 'comp' || mode === 'composition') {
                var compW = comp ? comp.width : 1920;
                var compH = comp ? comp.height : 1080;
                return is3D ? [compW / 2, compH / 2, 0] : [compW / 2, compH / 2];
            }

            // 2. Custom Center
            if (mode === 'custom' && params.customCenter && params.customCenter.length >= 2) {
                var cc = params.customCenter;
                return is3D ? [cc[0], cc[1], cc[2] || 0] : [cc[0], cc[1]];
            }

            // 3. Controller / Null Center
            if (mode === 'controller' || mode === 'null') {
                if (params.controllerLayer) {
                    try {
                        var cPos = params.controllerLayer.property('ADBE Transform Group').property('ADBE Position').value;
                        return is3D ? [cPos[0], cPos[1], cPos.length > 2 ? cPos[2] : 0] : [cPos[0], cPos[1]];
                    } catch (e) {}
                }
            }

            // 4. Selection Visual Center (Default)
            if (!layers || layers.length === 0) {
                var defW = comp ? comp.width : 1920;
                var defH = comp ? comp.height : 1080;
                return is3D ? [defW / 2, defH / 2, 0] : [defW / 2, defH / 2];
            }

            var boundsList = [];
            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                if (!layer) continue;

                var compCenter = null;
                var halfW = 50, halfH = 50;

                try {
                    var b = null;
                    if (global.SenseyFlowHost && global.SenseyFlowHost.Core && global.SenseyFlowHost.Core.Transforms) {
                        b = global.SenseyFlowHost.Core.Transforms.getLayerBounds(layer);
                    }
                    if (!b && typeof layer.sourceRectAtTime === 'function') {
                        var r = layer.sourceRectAtTime(layer.time || 0, false);
                        if (r && (r.width > 0 || r.height > 0)) {
                            b = { top: r.top, left: r.left, width: r.width, height: r.height };
                        }
                    }
                    if (b) {
                        halfW = Math.max(1, (b.width || 100) / 2);
                        halfH = Math.max(1, (b.height || 100) / 2);
                        var localMid = [b.left + halfW, b.top + halfH, 0];
                        if (global.SenseyFlowHost && global.SenseyFlowHost.Core && global.SenseyFlowHost.Core.Transforms) {
                            compCenter = global.SenseyFlowHost.Core.Transforms.localToComp(layer, localMid);
                        }
                    }
                } catch (eB) {}

                if (!compCenter) {
                    try {
                        var pProp = layer.property('ADBE Transform Group').property('ADBE Position');
                        if (pProp) {
                            var pVal = pProp.value;
                            compCenter = [pVal[0], pVal[1], pVal.length > 2 ? pVal[2] : 0];
                        }
                    } catch (eP) {
                        compCenter = [comp ? comp.width / 2 : 960, comp ? comp.height / 2 : 540, 0];
                    }
                }

                boundsList.push({
                    left: compCenter[0] - halfW,
                    right: compCenter[0] + halfW,
                    top: compCenter[1] - halfH,
                    bottom: compCenter[1] + halfH,
                    zMin: (compCenter[2] || 0) - halfW,
                    zMax: (compCenter[2] || 0) + halfW
                });
            }

            return this.computeBoundingBoxCenter(boundsList, is3D);
        },

        /**
         * Compute geometric bounding box midpoint from a list of bounding boxes.
         * Each box must have: { left, top, right (or width), bottom (or height), (zMin, zMax) }
         * @param {Array<Object>} boundsList 
         * @param {boolean} is3D 
         * @returns {Array<number>} Center point [cx, cy, cz]
         */
        computeBoundingBoxCenter: function (boundsList, is3D) {
            if (!boundsList || boundsList.length === 0) {
                return is3D ? [0, 0, 0] : [0, 0];
            }

            var minX = Infinity, maxX = -Infinity;
            var minY = Infinity, maxY = -Infinity;
            var minZ = Infinity, maxZ = -Infinity;
            var count = 0;

            for (var i = 0; i < boundsList.length; i++) {
                var b = boundsList[i];
                if (!b) continue;

                var l = (typeof b.left === 'number') ? b.left : ((typeof b.x === 'number') ? b.x : 0);
                var r = (typeof b.right === 'number') ? b.right : (l + (b.width || 0));
                var t = (typeof b.top === 'number') ? b.top : ((typeof b.y === 'number') ? b.y : 0);
                var bot = (typeof b.bottom === 'number') ? b.bottom : (t + (b.height || 0));

                if (l < minX) minX = l;
                if (r > maxX) maxX = r;
                if (t < minY) minY = t;
                if (bot > maxY) maxY = bot;

                if (is3D) {
                    var zm = (typeof b.zMin === 'number') ? b.zMin : ((typeof b.z === 'number') ? b.z : 0);
                    var zmx = (typeof b.zMax === 'number') ? b.zMax : zm;
                    if (zm < minZ) minZ = zm;
                    if (zmx > maxZ) maxZ = zmx;
                }
                count++;
            }

            if (count === 0) {
                return is3D ? [0, 0, 0] : [0, 0];
            }

            var cx = (minX + maxX) / 2;
            var cy = (minY + maxY) / 2;
            var cz = (minZ + maxZ) / 2;

            return is3D ? [cx, cy, isFinite(cz) ? cz : 0] : [cx, cy];
        }
    };

    // Attach to global SenseyFlowHost.Core in ExtendScript or export in Node.js
    if (global.SenseyFlowHost) {
        global.SenseyFlowHost.Core = global.SenseyFlowHost.Core || {};
        global.SenseyFlowHost.Core.Spatial = Spatial;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Spatial;
    }
})(typeof window !== 'undefined' ? window : ((typeof $ !== 'undefined' && $.global) ? $.global : (typeof global !== 'undefined' ? global : this)));
