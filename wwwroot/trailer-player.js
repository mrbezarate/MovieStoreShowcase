(function () {
    const audioEngine = {
        audioContext: null,
        masterGain: null,
        activeNodes: [],
        timers: [],
        soundEnabled: true
    };

    const playbackState = {
        animationFrameId: 0,
        canvas: null,
        blueprint: null,
        startTimestamp: 0,
        onProgress: null,
        onEnded: null,
        previousBuffer: null
    };

    function createSeededRandom(seedValue) {
        let currentState = Math.abs(Math.floor(seedValue)) % 2147483647;
        if (currentState === 0) {
            currentState = 1;
        }
        return function () {
            currentState = (currentState * 48271) % 2147483647;
            return (currentState - 1) / 2147483646;
        };
    }

    function clamp(value, minimum, maximum) {
        if (value < minimum) {
            return minimum;
        }
        if (value > maximum) {
            return maximum;
        }
        return value;
    }

    function lerp(start, end, amount) {
        return start + (end - start) * amount;
    }

    function easeOutCubic(progress) {
        const inverted = 1 - clamp(progress, 0, 1);
        return 1 - inverted * inverted * inverted;
    }

    function easeInOutQuad(progress) {
        const clamped = clamp(progress, 0, 1);
        if (clamped < 0.5) {
            return 2 * clamped * clamped;
        }
        return 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    }

    function parseHexColor(hexValue) {
        const cleaned = (hexValue || "#22303c").replace("#", "");
        const red = parseInt(cleaned.substring(0, 2), 16) || 34;
        const green = parseInt(cleaned.substring(2, 4), 16) || 48;
        const blue = parseInt(cleaned.substring(4, 6), 16) || 60;
        return { red: red, green: green, blue: blue };
    }

    function hexToRgba(hexValue, alpha) {
        const rgb = parseHexColor(hexValue);
        return `rgba(${rgb.red}, ${rgb.green}, ${rgb.blue}, ${clamp(alpha, 0, 1).toFixed(3)})`;
    }

    function mixHex(firstHex, secondHex, ratio) {
        const first = parseHexColor(firstHex);
        const second = parseHexColor(secondHex);
        const amount = clamp(ratio, 0, 1);
        const red = Math.round(lerp(first.red, second.red, amount));
        const green = Math.round(lerp(first.green, second.green, amount));
        const blue = Math.round(lerp(first.blue, second.blue, amount));
        return `rgb(${red}, ${green}, ${blue})`;
    }

    function getPalette(blueprint) {
        return {
            top: blueprint.backgroundTopHex || "#161d29",
            bottom: blueprint.backgroundBottomHex || "#3c2a24",
            horizon: blueprint.horizonHex || "#c96f3c",
            silhouette: blueprint.silhouetteHex || "#0f141c",
            accent: blueprint.accentHex || "#e88b4c",
            text: blueprint.textHex || "#f4f1ea"
        };
    }

    function prepareCanvas(canvas) {
        const bounds = canvas.getBoundingClientRect();
        const logicalWidth = bounds.width > 40 ? bounds.width : 640;
        const logicalHeight = logicalWidth * (9 / 16);
        const deviceRatio = Math.min(window.devicePixelRatio || 1, 2);
        const targetWidth = Math.max(320, Math.round(logicalWidth * deviceRatio));
        const targetHeight = Math.max(180, Math.round(logicalHeight * deviceRatio));
        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
            canvas.width = targetWidth;
            canvas.height = targetHeight;
        }
        return { width: targetWidth, height: targetHeight };
    }

    function drawSky(canvasContext, width, height, palette, horizonRatio) {
        const skyGradient = canvasContext.createLinearGradient(0, 0, 0, height);
        skyGradient.addColorStop(0, palette.top);
        skyGradient.addColorStop(clamp(horizonRatio, 0.25, 0.85), palette.bottom);
        skyGradient.addColorStop(1, palette.horizon);
        canvasContext.fillStyle = skyGradient;
        canvasContext.fillRect(0, 0, width, height);
    }

    function renderCitySkyline(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.62);
        const horizonY = height * 0.68;
        const glowGradient = canvasContext.createRadialGradient(
            width * (0.28 + generator() * 0.44),
            horizonY * 0.85,
            width * 0.02,
            width * 0.5,
            horizonY,
            width * 0.55);
        glowGradient.addColorStop(0, hexToRgba(palette.accent, 0.42));
        glowGradient.addColorStop(1, hexToRgba(palette.accent, 0));
        canvasContext.fillStyle = glowGradient;
        canvasContext.fillRect(0, 0, width, height);
        const moonX = width * (0.18 + generator() * 0.64);
        const moonY = height * (0.24 + generator() * 0.14);
        canvasContext.fillStyle = hexToRgba(palette.text, 0.82);
        canvasContext.beginPath();
        canvasContext.arc(moonX, moonY, height * 0.045, 0, Math.PI * 2);
        canvasContext.fill();
        for (let layer = 0; layer < 3; layer++) {
            const layerShade = mixHex(palette.bottom, palette.silhouette, 0.38 + layer * 0.31);
            const parallaxShift = (localTime - 0.5) * width * (0.015 + layer * 0.02);
            const buildingCount = 14 - layer * 2;
            const minHeight = height * (0.16 + layer * 0.05);
            const maxHeight = height * (0.34 + layer * 0.09);
            const baseY = horizonY + layer * height * 0.07;
            canvasContext.fillStyle = layerShade;
            let cursorX = -width * 0.12 - parallaxShift;
            for (let index = 0; index < buildingCount; index++) {
                const buildingWidth = width * (0.045 + generator() * 0.065);
                const buildingHeight = lerp(minHeight, maxHeight, generator());
                const buildingTop = baseY - buildingHeight;
                canvasContext.fillStyle = layerShade;
                canvasContext.fillRect(cursorX, buildingTop, buildingWidth + 1, height - buildingTop);
                if (generator() > 0.55) {
                    const spireX = cursorX + buildingWidth * 0.5;
                    canvasContext.fillRect(spireX - 1.5, buildingTop - height * 0.07, 3, height * 0.07);
                    const blink = Math.sin(localTime * 12 + index * 2.1) > 0.25 ? 0.95 : 0.2;
                    canvasContext.fillStyle = hexToRgba(palette.accent, blink);
                    canvasContext.beginPath();
                    canvasContext.arc(spireX, buildingTop - height * 0.07, 2.5, 0, Math.PI * 2);
                    canvasContext.fill();
                }
                if (layer >= 1) {
                    const columns = Math.max(2, Math.floor(buildingWidth / (width * 0.016)));
                    const rows = Math.max(3, Math.floor(buildingHeight / (height * 0.045)));
                    for (let row = 1; row < rows; row++) {
                        for (let column = 0; column < columns; column++) {
                            if (generator() > 0.64) {
                                const windowX = cursorX + buildingWidth * 0.14 + column * (buildingWidth * 0.72 / columns);
                                const windowY = buildingTop + row * (buildingHeight / rows);
                                const flicker = Math.sin(localTime * 5 + row + column + index) * 0.12 + 0.72;
                                canvasContext.fillStyle = hexToRgba(palette.accent, flicker * (0.45 + layer * 0.22));
                                canvasContext.fillRect(windowX, windowY, Math.max(2, buildingWidth * 0.1), Math.max(2, height * 0.014));
                            }
                        }
                    }
                }
                cursorX += buildingWidth * (0.82 + generator() * 0.28);
            }
            const mistGradient = canvasContext.createLinearGradient(0, baseY - height * 0.08, 0, baseY + height * 0.08);
            mistGradient.addColorStop(0, hexToRgba(palette.horizon, 0));
            mistGradient.addColorStop(1, hexToRgba(palette.horizon, 0.22 - layer * 0.05));
            canvasContext.fillStyle = mistGradient;
            canvasContext.fillRect(0, baseY - height * 0.08, width, height * 0.16);
        }
        drawRainOverlay(canvasContext, width, height, palette, localTime, weatherIntensity * 0.65, sceneSeed + 17);
    }

    function renderOceanLighthouse(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.56);
        const horizonY = height * 0.58;
        canvasContext.fillStyle = hexToRgba(palette.text, 0.78);
        const moonX = width * 0.24;
        const moonY = height * 0.26;
        canvasContext.beginPath();
        canvasContext.arc(moonX, moonY, height * 0.055, 0, Math.PI * 2);
        canvasContext.fill();
        canvasContext.fillStyle = mixHex(palette.top, palette.bottom, 0.45);
        for (let cloud = 0; cloud < 5; cloud++) {
            const cloudX = ((generator() * width + localTime * width * (0.04 + cloud * 0.01)) % (width * 1.35)) - width * 0.2;
            const cloudY = height * (0.18 + generator() * 0.22);
            const cloudWidth = width * (0.16 + generator() * 0.16);
            canvasContext.fillStyle = hexToRgba(palette.top, 0.35);
            canvasContext.beginPath();
            canvasContext.ellipse(cloudX, cloudY, cloudWidth, height * 0.032, 0, 0, Math.PI * 2);
            canvasContext.fill();
        }
        const seaGradient = canvasContext.createLinearGradient(0, horizonY, 0, height);
        seaGradient.addColorStop(0, mixHex(palette.bottom, palette.silhouette, 0.5));
        seaGradient.addColorStop(1, palette.silhouette);
        canvasContext.fillStyle = seaGradient;
        canvasContext.fillRect(0, horizonY, width, height - horizonY);
        for (let waveIndex = 0; waveIndex < 16; waveIndex++) {
            const depth = waveIndex / 15;
            const waveY = lerp(horizonY + 4, height - 10, depth * depth);
            canvasContext.strokeStyle = hexToRgba(palette.horizon, 0.14 + depth * 0.22);
            canvasContext.lineWidth = 1.2 + depth * 2.2;
            canvasContext.beginPath();
            for (let stepX = 0; stepX <= width; stepX += width / 28) {
                const offset = Math.sin(stepX * 0.02 + localTime * 7 + waveIndex * 1.3) * (2 + depth * 8);
                if (stepX === 0) {
                    canvasContext.moveTo(stepX, waveY + offset);
                } else {
                    canvasContext.lineTo(stepX, waveY + offset);
                }
            }
            canvasContext.stroke();
        }
        for (let glint = 0; glint < 14; glint++) {
            const glintY = horizonY + glint * ((height - horizonY) / 14);
            const spread = 10 + glint * 3.5;
            const shimmerX = moonX + Math.sin(localTime * 8 + glint) * 8;
            canvasContext.fillStyle = hexToRgba(palette.text, 0.34 - glint * 0.02);
            canvasContext.fillRect(shimmerX - spread * 0.5, glintY, spread, 2 + glint * 0.2);
        }
        const cliffX = width * 0.68;
        const towerX = width * 0.77;
        const towerBaseY = height * 0.54;
        const towerTopY = height * 0.28;
        const sweepAngle = Math.sin(localTime * Math.PI * 2) * 0.26;
        canvasContext.save();
        canvasContext.translate(towerX, towerTopY + height * 0.015);
        canvasContext.rotate(sweepAngle);
        const leftBeam = canvasContext.createLinearGradient(0, 0, -width * 0.85, 0);
        leftBeam.addColorStop(0, hexToRgba(palette.accent, 0.55));
        leftBeam.addColorStop(1, hexToRgba(palette.accent, 0));
        canvasContext.fillStyle = leftBeam;
        canvasContext.beginPath();
        canvasContext.moveTo(0, -height * 0.012);
        canvasContext.lineTo(-width * 0.85, -height * 0.14);
        canvasContext.lineTo(-width * 0.85, height * 0.12);
        canvasContext.lineTo(0, height * 0.012);
        canvasContext.closePath();
        canvasContext.fill();
        const rightBeam = canvasContext.createLinearGradient(0, 0, width * 0.35, 0);
        rightBeam.addColorStop(0, hexToRgba(palette.accent, 0.35));
        rightBeam.addColorStop(1, hexToRgba(palette.accent, 0));
        canvasContext.fillStyle = rightBeam;
        canvasContext.beginPath();
        canvasContext.moveTo(0, -height * 0.012);
        canvasContext.lineTo(width * 0.35, -height * 0.08);
        canvasContext.lineTo(width * 0.35, height * 0.08);
        canvasContext.lineTo(0, height * 0.012);
        canvasContext.closePath();
        canvasContext.fill();
        canvasContext.restore();
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.beginPath();
        canvasContext.moveTo(cliffX - width * 0.1, height);
        canvasContext.lineTo(cliffX, height * 0.62);
        canvasContext.lineTo(towerX - width * 0.07, towerBaseY + height * 0.02);
        canvasContext.lineTo(width, towerBaseY);
        canvasContext.lineTo(width, height);
        canvasContext.closePath();
        canvasContext.fill();
        canvasContext.fillStyle = mixHex(palette.silhouette, palette.text, 0.12);
        canvasContext.beginPath();
        canvasContext.moveTo(towerX - width * 0.026, towerBaseY + height * 0.02);
        canvasContext.lineTo(towerX - width * 0.015, towerTopY + height * 0.03);
        canvasContext.lineTo(towerX + width * 0.015, towerTopY + height * 0.03);
        canvasContext.lineTo(towerX + width * 0.026, towerBaseY + height * 0.02);
        canvasContext.closePath();
        canvasContext.fill();
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.fillRect(towerX - width * 0.018, towerTopY + height * 0.026, width * 0.036, height * 0.012);
        canvasContext.fillStyle = palette.accent;
        canvasContext.fillRect(towerX - width * 0.011, towerTopY, width * 0.022, height * 0.028);
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.beginPath();
        canvasContext.moveTo(towerX - width * 0.018, towerTopY);
        canvasContext.lineTo(towerX, towerTopY - height * 0.032);
        canvasContext.lineTo(towerX + width * 0.018, towerTopY);
        canvasContext.closePath();
        canvasContext.fill();
        drawRainOverlay(canvasContext, width, height, palette, localTime, weatherIntensity * 0.85, sceneSeed + 31);
    }

    function renderAlpineRidge(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.6);
        const sunX = width * (0.35 + generator() * 0.3);
        const sunY = height * (0.4 + localTime * 0.04);
        const halo = canvasContext.createRadialGradient(sunX, sunY, height * 0.02, sunX, sunY, height * 0.38);
        halo.addColorStop(0, hexToRgba(palette.accent, 0.72));
        halo.addColorStop(0.35, hexToRgba(palette.horizon, 0.28));
        halo.addColorStop(1, hexToRgba(palette.horizon, 0));
        canvasContext.fillStyle = halo;
        canvasContext.fillRect(0, 0, width, height);
        canvasContext.fillStyle = hexToRgba(palette.text, 0.85);
        canvasContext.beginPath();
        canvasContext.arc(sunX, sunY, height * 0.055, 0, Math.PI * 2);
        canvasContext.fill();
        for (let ridge = 0; ridge < 4; ridge++) {
            const baseHeight = height * (0.42 + ridge * 0.11);
            const variance = height * (0.18 - ridge * 0.015);
            const points = 9 + ridge;
            const shift = (localTime - 0.5) * width * (0.012 + ridge * 0.016);
            canvasContext.fillStyle = mixHex(palette.horizon, palette.silhouette, 0.25 + ridge * 0.25);
            canvasContext.beginPath();
            canvasContext.moveTo(-width * 0.15, height);
            for (let pointIndex = 0; pointIndex <= points; pointIndex++) {
                const pointX = lerp(-width * 0.12, width * 1.12, pointIndex / points) - shift;
                const peak = pointIndex % 2 === 0 ? generator() * variance : generator() * variance * 0.35;
                canvasContext.lineTo(pointX, baseHeight - peak);
            }
            canvasContext.lineTo(width * 1.15, height);
            canvasContext.closePath();
            canvasContext.fill();
            const mist = canvasContext.createLinearGradient(0, baseHeight - height * 0.06, 0, baseHeight + height * 0.12);
            mist.addColorStop(0, hexToRgba(palette.horizon, 0));
            mist.addColorStop(1, hexToRgba(palette.horizon, 0.18));
            canvasContext.fillStyle = mist;
            canvasContext.fillRect(0, baseHeight - height * 0.06, width, height * 0.18);
        }
        canvasContext.strokeStyle = hexToRgba(palette.silhouette, 0.72);
        canvasContext.lineWidth = 2;
        for (let bird = 0; bird < 4; bird++) {
            const birdX = width * (0.2 + bird * 0.07 + localTime * 0.18);
            const birdY = height * (0.3 + Math.sin(localTime * 6 + bird) * 0.02 + bird * 0.025);
            const flap = Math.sin(localTime * 16 + bird * 1.7) * 5;
            canvasContext.beginPath();
            canvasContext.moveTo(birdX - 8, birdY + flap);
            canvasContext.quadraticCurveTo(birdX - 3, birdY - 4, birdX, birdY);
            canvasContext.quadraticCurveTo(birdX + 3, birdY - 4, birdX + 8, birdY + flap);
            canvasContext.stroke();
        }
        drawSnowOverlay(canvasContext, width, height, palette, localTime, weatherIntensity * 0.45, sceneSeed + 41);
    }

    function renderOrbitalPlanet(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.fillRect(0, 0, width, height);
        const nebula = canvasContext.createRadialGradient(
            width * 0.62,
            height * 0.36,
            width * 0.02,
            width * 0.56,
            height * 0.44,
            width * 0.7);
        nebula.addColorStop(0, hexToRgba(palette.bottom, 0.75));
        nebula.addColorStop(0.5, hexToRgba(palette.top, 0.65));
        nebula.addColorStop(1, hexToRgba(palette.silhouette, 0));
        canvasContext.fillStyle = nebula;
        canvasContext.fillRect(0, 0, width, height);
        const starCount = Math.round(90 + weatherIntensity * 50);
        for (let star = 0; star < starCount; star++) {
            const starX = generator() * width;
            const starY = generator() * height;
            const radius = generator() * 1.8 + 0.5;
            const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(localTime * 4 + star * 0.7));
            canvasContext.fillStyle = hexToRgba(palette.text, twinkle * 0.85);
            canvasContext.beginPath();
            canvasContext.arc(starX, starY, radius, 0, Math.PI * 2);
            canvasContext.fill();
        }
        const planetX = width * 0.52;
        const planetY = height * 0.56;
        const planetRadius = height * 0.25;
        canvasContext.save();
        canvasContext.translate(planetX, planetY);
        canvasContext.rotate(-0.24);
        canvasContext.strokeStyle = hexToRgba(palette.horizon, 0.45);
        canvasContext.lineWidth = planetRadius * 0.14;
        canvasContext.beginPath();
        canvasContext.ellipse(0, 0, planetRadius * 2.1, planetRadius * 0.42, 0, Math.PI, Math.PI * 2);
        canvasContext.stroke();
        canvasContext.strokeStyle = hexToRgba(palette.accent, 0.35);
        canvasContext.lineWidth = planetRadius * 0.05;
        canvasContext.beginPath();
        canvasContext.ellipse(0, 0, planetRadius * 2.38, planetRadius * 0.48, 0, Math.PI, Math.PI * 2);
        canvasContext.stroke();
        canvasContext.restore();
        const bodyGradient = canvasContext.createRadialGradient(
            planetX - planetRadius * 0.42,
            planetY - planetRadius * 0.42,
            planetRadius * 0.12,
            planetX,
            planetY,
            planetRadius * 1.05);
        bodyGradient.addColorStop(0, palette.horizon);
        bodyGradient.addColorStop(0.55, palette.bottom);
        bodyGradient.addColorStop(1, palette.silhouette);
        canvasContext.fillStyle = bodyGradient;
        canvasContext.beginPath();
        canvasContext.arc(planetX, planetY, planetRadius, 0, Math.PI * 2);
        canvasContext.fill();
        canvasContext.save();
        canvasContext.beginPath();
        canvasContext.arc(planetX, planetY, planetRadius, 0, Math.PI * 2);
        canvasContext.clip();
        for (let band = 0; band < 5; band++) {
            const bandY = planetY - planetRadius * 0.55 + band * planetRadius * 0.28;
            canvasContext.fillStyle = hexToRgba(palette.top, 0.2 + (band % 2) * 0.12);
            canvasContext.fillRect(planetX - planetRadius, bandY, planetRadius * 2, planetRadius * 0.12);
        }
        canvasContext.restore();
        canvasContext.strokeStyle = hexToRgba(palette.accent, 0.75);
        canvasContext.lineWidth = 3;
        canvasContext.beginPath();
        canvasContext.arc(planetX, planetY, planetRadius + 1, Math.PI * 1.02, Math.PI * 1.78);
        canvasContext.stroke();
        canvasContext.save();
        canvasContext.translate(planetX, planetY);
        canvasContext.rotate(-0.24);
        canvasContext.strokeStyle = hexToRgba(palette.horizon, 0.65);
        canvasContext.lineWidth = planetRadius * 0.14;
        canvasContext.beginPath();
        canvasContext.ellipse(0, 0, planetRadius * 2.1, planetRadius * 0.42, 0, 0, Math.PI);
        canvasContext.stroke();
        canvasContext.strokeStyle = hexToRgba(palette.accent, 0.45);
        canvasContext.lineWidth = planetRadius * 0.05;
        canvasContext.beginPath();
        canvasContext.ellipse(0, 0, planetRadius * 2.38, planetRadius * 0.48, 0, 0, Math.PI);
        canvasContext.stroke();
        canvasContext.restore();
        const craftX = lerp(width * 0.16, width * 0.84, localTime);
        const craftY = height * 0.29 + Math.sin(localTime * 3) * height * 0.02;
        canvasContext.fillStyle = palette.text;
        canvasContext.fillRect(craftX - 6, craftY - 2, 12, 4);
        canvasContext.fillRect(craftX - 2, craftY - 7, 4, 14);
        canvasContext.fillStyle = palette.accent;
        canvasContext.beginPath();
        canvasContext.arc(craftX + 7, craftY, 2.2, 0, Math.PI * 2);
        canvasContext.fill();
    }

    function renderNightHighway(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        drawSky(canvasContext, width, height, palette, 0.5);
        const vanishX = width * 0.5;
        const vanishY = height * 0.52;
        const horizonGlow = canvasContext.createRadialGradient(vanishX, vanishY, 4, vanishX, vanishY, width * 0.32);
        horizonGlow.addColorStop(0, hexToRgba(palette.accent, 0.5));
        horizonGlow.addColorStop(1, hexToRgba(palette.accent, 0));
        canvasContext.fillStyle = horizonGlow;
        canvasContext.fillRect(0, 0, width, height);
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.fillRect(0, vanishY, width, height - vanishY);
        canvasContext.fillStyle = mixHex(palette.silhouette, palette.bottom, 0.28);
        canvasContext.beginPath();
        canvasContext.moveTo(vanishX - width * 0.02, vanishY);
        canvasContext.lineTo(vanishX + width * 0.02, vanishY);
        canvasContext.lineTo(width * 0.94, height);
        canvasContext.lineTo(width * 0.06, height);
        canvasContext.closePath();
        canvasContext.fill();
        canvasContext.strokeStyle = hexToRgba(palette.horizon, 0.55);
        canvasContext.lineWidth = 2;
        canvasContext.beginPath();
        canvasContext.moveTo(vanishX - width * 0.018, vanishY);
        canvasContext.lineTo(width * 0.1, height);
        canvasContext.moveTo(vanishX + width * 0.018, vanishY);
        canvasContext.lineTo(width * 0.9, height);
        canvasContext.stroke();
        const dashCount = 10;
        for (let dash = 0; dash < dashCount; dash++) {
            const rawProgress = (dash / dashCount + localTime * 1.8) % 1;
            const depthStart = rawProgress * rawProgress;
            const depthEnd = Math.min(1, (rawProgress + 0.05) * (rawProgress + 0.05));
            const yStart = lerp(vanishY, height, depthStart);
            const yEnd = lerp(vanishY, height, depthEnd);
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.35 + depthStart * 0.65);
            const halfWidthStart = 1 + depthStart * 3.5;
            const halfWidthEnd = 1 + depthEnd * 5.2;
            canvasContext.beginPath();
            canvasContext.moveTo(vanishX - halfWidthStart, yStart);
            canvasContext.lineTo(vanishX + halfWidthStart, yStart);
            canvasContext.lineTo(vanishX + halfWidthEnd, yEnd);
            canvasContext.lineTo(vanishX - halfWidthEnd, yEnd);
            canvasContext.closePath();
            canvasContext.fill();
        }
        for (let lamp = 0; lamp < 7; lamp++) {
            const progress = (lamp / 7 + localTime * 1.1) % 1;
            const depth = progress * progress;
            const groundY = lerp(vanishY, height * 0.95, depth);
            const poleHeight = lerp(height * 0.03, height * 0.42, depth);
            const leftX = lerp(vanishX - width * 0.03, width * 0.02, depth);
            const rightX = lerp(vanishX + width * 0.03, width * 0.98, depth);
            canvasContext.strokeStyle = palette.silhouette;
            canvasContext.lineWidth = 1.5 + depth * 4;
            canvasContext.beginPath();
            canvasContext.moveTo(leftX, groundY);
            canvasContext.lineTo(leftX, groundY - poleHeight);
            canvasContext.lineTo(leftX + poleHeight * 0.25, groundY - poleHeight);
            canvasContext.moveTo(rightX, groundY);
            canvasContext.lineTo(rightX, groundY - poleHeight);
            canvasContext.lineTo(rightX - poleHeight * 0.25, groundY - poleHeight);
            canvasContext.stroke();
            const lightRadius = 2 + depth * 12;
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.72);
            canvasContext.beginPath();
            canvasContext.arc(leftX + poleHeight * 0.25, groundY - poleHeight, lightRadius * 0.45, 0, Math.PI * 2);
            canvasContext.arc(rightX - poleHeight * 0.25, groundY - poleHeight, lightRadius * 0.45, 0, Math.PI * 2);
            canvasContext.fill();
        }
        const carProgress = (0.35 + localTime * 0.42) % 0.85;
        const carDepth = carProgress * carProgress;
        const carY = lerp(vanishY + 6, height * 0.85, carDepth);
        const laneOffset = lerp(width * 0.01, width * 0.14, carDepth);
        const tailRadius = 2 + carDepth * 8;
        canvasContext.fillStyle = hexToRgba("#ef4444", 0.9);
        canvasContext.beginPath();
        canvasContext.arc(vanishX + laneOffset - tailRadius * 1.4, carY, tailRadius, 0, Math.PI * 2);
        canvasContext.arc(vanishX + laneOffset + tailRadius * 1.4, carY, tailRadius, 0, Math.PI * 2);
        canvasContext.fill();
        drawRainOverlay(canvasContext, width, height, palette, localTime, weatherIntensity * 0.55, sceneSeed + 55);
    }

    function renderMistyForest(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.65);
        for (let shaft = 0; shaft < 4; shaft++) {
            const shaftX = width * (0.16 + shaft * 0.22 + Math.sin(localTime * 2 + shaft) * 0.02);
            const shaftGradient = canvasContext.createLinearGradient(shaftX, 0, shaftX + width * 0.12, height);
            shaftGradient.addColorStop(0, hexToRgba(palette.accent, 0.18));
            shaftGradient.addColorStop(1, hexToRgba(palette.accent, 0));
            canvasContext.fillStyle = shaftGradient;
            canvasContext.beginPath();
            canvasContext.moveTo(shaftX, 0);
            canvasContext.lineTo(shaftX + width * 0.06, 0);
            canvasContext.lineTo(shaftX + width * 0.2, height);
            canvasContext.lineTo(shaftX + width * 0.08, height);
            canvasContext.closePath();
            canvasContext.fill();
        }
        for (let layer = 0; layer < 4; layer++) {
            const treeColor = mixHex(palette.bottom, palette.silhouette, 0.25 + layer * 0.25);
            const shift = (localTime - 0.5) * width * (0.01 + layer * 0.022);
            const treeCount = 20 - layer * 3;
            const baseY = height * (0.72 + layer * 0.09);
            canvasContext.fillStyle = treeColor;
            canvasContext.fillRect(0, baseY - height * 0.02, width, height - baseY + height * 0.04);
            for (let tree = 0; tree < treeCount; tree++) {
                const treeX = lerp(-width * 0.08, width * 1.08, tree / treeCount) + (generator() - 0.5) * width * 0.05 - shift;
                const treeHeight = height * (0.28 + generator() * 0.26 + layer * 0.05);
                const treeWidth = width * (0.035 + generator() * 0.025 + layer * 0.012);
                const trunkWidth = Math.max(3, treeWidth * 0.16);
                canvasContext.fillRect(treeX - trunkWidth * 0.5, baseY - treeHeight * 0.22, trunkWidth, treeHeight * 0.25);
                for (let tier = 0; tier < 3; tier++) {
                    const tierTop = baseY - treeHeight + tier * treeHeight * 0.22;
                    const tierBottom = tierTop + treeHeight * 0.42;
                    const tierHalfWidth = treeWidth * (0.45 + tier * 0.26);
                    canvasContext.beginPath();
                    canvasContext.moveTo(treeX, tierTop);
                    canvasContext.lineTo(treeX - tierHalfWidth, tierBottom);
                    canvasContext.lineTo(treeX + tierHalfWidth, tierBottom);
                    canvasContext.closePath();
                    canvasContext.fill();
                }
            }
            const fogBandY = baseY - height * 0.12;
            const fogGradient = canvasContext.createLinearGradient(0, fogBandY, 0, fogBandY + height * 0.16);
            fogGradient.addColorStop(0, hexToRgba(palette.horizon, 0));
            fogGradient.addColorStop(0.5, hexToRgba(palette.horizon, 0.22 + weatherIntensity * 0.12));
            fogGradient.addColorStop(1, hexToRgba(palette.horizon, 0));
            canvasContext.fillStyle = fogGradient;
            canvasContext.fillRect(0, fogBandY, width, height * 0.16);
        }
        drawSnowOverlay(canvasContext, width, height, palette, localTime, weatherIntensity * 0.25, sceneSeed + 71);
    }

    function renderRadarConsole(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.fillRect(0, 0, width, height);
        canvasContext.strokeStyle = hexToRgba(palette.horizon, 0.12);
        canvasContext.lineWidth = 1;
        const gridStep = Math.round(height / 10);
        for (let gridX = 0; gridX < width; gridX += gridStep) {
            canvasContext.beginPath();
            canvasContext.moveTo(gridX, 0);
            canvasContext.lineTo(gridX, height);
            canvasContext.stroke();
        }
        for (let gridY = 0; gridY < height; gridY += gridStep) {
            canvasContext.beginPath();
            canvasContext.moveTo(0, gridY);
            canvasContext.lineTo(width, gridY);
            canvasContext.stroke();
        }
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const radarRadius = height * 0.34;
        const sweepAngle = localTime * Math.PI * 2 - Math.PI * 0.5;
        canvasContext.fillStyle = hexToRgba(palette.top, 0.85);
        canvasContext.beginPath();
        canvasContext.arc(centerX, centerY, radarRadius, 0, Math.PI * 2);
        canvasContext.fill();
        canvasContext.strokeStyle = hexToRgba(palette.accent, 0.4);
        for (let ring = 1; ring <= 4; ring++) {
            canvasContext.lineWidth = ring === 4 ? 2 : 1;
            canvasContext.beginPath();
            canvasContext.arc(centerX, centerY, radarRadius * (ring / 4), 0, Math.PI * 2);
            canvasContext.stroke();
        }
        canvasContext.beginPath();
        canvasContext.moveTo(centerX - radarRadius, centerY);
        canvasContext.lineTo(centerX + radarRadius, centerY);
        canvasContext.moveTo(centerX, centerY - radarRadius);
        canvasContext.lineTo(centerX, centerY + radarRadius);
        canvasContext.stroke();
        canvasContext.save();
        canvasContext.translate(centerX, centerY);
        for (let wedge = 0; wedge < 12; wedge++) {
            const sliceAngle = sweepAngle - wedge * 0.06;
            canvasContext.fillStyle = hexToRgba(palette.accent, (1 - wedge / 12) * 0.24);
            canvasContext.beginPath();
            canvasContext.moveTo(0, 0);
            canvasContext.arc(0, 0, radarRadius, sliceAngle - 0.07, sliceAngle);
            canvasContext.closePath();
            canvasContext.fill();
        }
        canvasContext.strokeStyle = palette.accent;
        canvasContext.lineWidth = 2.5;
        canvasContext.beginPath();
        canvasContext.moveTo(0, 0);
        canvasContext.lineTo(Math.cos(sweepAngle) * radarRadius, Math.sin(sweepAngle) * radarRadius);
        canvasContext.stroke();
        canvasContext.restore();
        const blipCount = Math.round(6 + weatherIntensity * 6);
        for (let blip = 0; blip < blipCount; blip++) {
            const angle = generator() * Math.PI * 2;
            const distance = radarRadius * (0.2 + generator() * 0.72);
            const blipX = centerX + Math.cos(angle) * distance;
            const blipY = centerY + Math.sin(angle) * distance;
            const pulse = Math.abs(Math.sin(localTime * 6 + blip));
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.35 + pulse * 0.65);
            canvasContext.beginPath();
            canvasContext.arc(blipX, blipY, 3 + pulse * 2.5, 0, Math.PI * 2);
            canvasContext.fill();
            canvasContext.strokeStyle = hexToRgba(palette.text, 0.3);
            canvasContext.lineWidth = 1;
            canvasContext.beginPath();
            canvasContext.arc(blipX, blipY, 7 + pulse * 6, 0, Math.PI * 2);
            canvasContext.stroke();
        }
        for (let bar = 0; bar < 7; bar++) {
            const barWidth = width * 0.08 * (0.35 + 0.6 * Math.abs(Math.sin(localTime * 3.5 + bar * 1.1 + generator())));
            const barY = height * 0.25 + bar * height * 0.075;
            canvasContext.fillStyle = hexToRgba(palette.horizon, 0.28);
            canvasContext.fillRect(width * 0.06, barY, width * 0.1, height * 0.025);
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.72);
            canvasContext.fillRect(width * 0.06, barY, barWidth, height * 0.025);
            canvasContext.fillStyle = hexToRgba(palette.horizon, 0.28);
            canvasContext.fillRect(width * 0.84, barY, width * 0.1, height * 0.025);
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.72);
            canvasContext.fillRect(width * 0.94 - barWidth, barY, barWidth, height * 0.025);
        }
    }

    function renderDesertDunes(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.54);
        const sunX = width * (0.36 + generator() * 0.28);
        const sunY = height * 0.42;
        const sunGlow = canvasContext.createRadialGradient(sunX, sunY, height * 0.05, sunX, sunY, height * 0.4);
        sunGlow.addColorStop(0, hexToRgba(palette.accent, 0.72));
        sunGlow.addColorStop(0.5, hexToRgba(palette.horizon, 0.28));
        sunGlow.addColorStop(1, hexToRgba(palette.horizon, 0));
        canvasContext.fillStyle = sunGlow;
        canvasContext.fillRect(0, 0, width, height);
        canvasContext.fillStyle = hexToRgba(palette.text, 0.88);
        canvasContext.beginPath();
        canvasContext.arc(sunX, sunY, height * 0.11, 0, Math.PI * 2);
        canvasContext.fill();
        for (let dune = 0; dune < 4; dune++) {
            const baseY = height * (0.5 + dune * 0.11);
            const curveShift = (localTime - 0.5) * width * (0.015 + dune * 0.018);
            const ridgeColor = mixHex(palette.horizon, palette.silhouette, 0.18 + dune * 0.24);
            const crestColor = mixHex(palette.accent, palette.horizon, dune * 0.22);
            canvasContext.fillStyle = ridgeColor;
            canvasContext.beginPath();
            canvasContext.moveTo(-width * 0.15, height);
            canvasContext.lineTo(-width * 0.15, baseY);
            canvasContext.bezierCurveTo(
                width * 0.2 - curveShift,
                baseY - height * (0.08 + generator() * 0.07),
                width * 0.55 - curveShift,
                baseY + height * (0.06 + generator() * 0.04),
                width * 1.15,
                baseY - height * 0.05);
            canvasContext.lineTo(width * 1.15, height);
            canvasContext.closePath();
            canvasContext.fill();
            canvasContext.strokeStyle = hexToRgba(crestColor, 0.48 - dune * 0.08);
            canvasContext.lineWidth = 2;
            canvasContext.beginPath();
            canvasContext.moveTo(-width * 0.15, baseY);
            canvasContext.bezierCurveTo(
                width * 0.2 - curveShift,
                baseY - height * (0.08 + generator() * 0.07),
                width * 0.55 - curveShift,
                baseY + height * (0.06 + generator() * 0.04),
                width * 1.15,
                baseY - height * 0.05);
            canvasContext.stroke();
        }
        const poleX = width * 0.25;
        const poleBase = height * 0.72;
        canvasContext.strokeStyle = palette.silhouette;
        canvasContext.lineWidth = 3;
        canvasContext.beginPath();
        canvasContext.moveTo(poleX, poleBase);
        canvasContext.lineTo(poleX, poleBase - height * 0.16);
        canvasContext.moveTo(poleX - 18, poleBase - height * 0.13);
        canvasContext.lineTo(poleX + 18, poleBase - height * 0.13);
        canvasContext.stroke();
        for (let dust = 0; dust < Math.round(14 + weatherIntensity * 16); dust++) {
            const dustX = ((generator() * width + localTime * width * 0.45) % width);
            const dustY = height * (0.58 + generator() * 0.36);
            canvasContext.fillStyle = hexToRgba(palette.text, 0.18);
            canvasContext.fillRect(dustX, dustY, 18 + generator() * 34, 1.5);
        }
    }

    function renderStormBridge(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        drawSky(canvasContext, width, height, palette, 0.58);
        const flashWindow = Math.abs(localTime - 0.54);
        if (flashWindow < 0.045) {
            const flashStrength = (1 - flashWindow / 0.045) * 0.45;
            canvasContext.fillStyle = hexToRgba(palette.text, flashStrength);
            canvasContext.fillRect(0, 0, width, height);
        }
        const waterY = height * 0.68;
        canvasContext.fillStyle = mixHex(palette.bottom, palette.silhouette, 0.58);
        canvasContext.fillRect(0, waterY, width, height - waterY);
        const deckY = height * 0.62;
        const leftTowerX = width * 0.28;
        const rightTowerX = width * 0.72;
        const towerTopY = height * 0.24;
        canvasContext.strokeStyle = palette.silhouette;
        canvasContext.lineWidth = 3;
        canvasContext.beginPath();
        canvasContext.moveTo(0, deckY - height * 0.06);
        canvasContext.quadraticCurveTo(leftTowerX * 0.5, deckY - height * 0.09, leftTowerX, towerTopY);
        canvasContext.quadraticCurveTo(width * 0.5, height * 0.6, rightTowerX, towerTopY);
        canvasContext.quadraticCurveTo(rightTowerX + (width - rightTowerX) * 0.5, deckY - height * 0.09, width, deckY - height * 0.06);
        canvasContext.stroke();
        canvasContext.lineWidth = 1.2;
        canvasContext.strokeStyle = hexToRgba(palette.silhouette, 0.75);
        for (let cable = 1; cable < 22; cable++) {
            const cableX = lerp(leftTowerX, rightTowerX, cable / 22);
            const normalized = (cable / 22) * 2 - 1;
            const curveY = lerp(towerTopY, height * 0.42, 1 - normalized * normalized);
            canvasContext.beginPath();
            canvasContext.moveTo(cableX, curveY);
            canvasContext.lineTo(cableX, deckY);
            canvasContext.stroke();
        }
        canvasContext.fillStyle = palette.silhouette;
        const towerWidth = width * 0.032;
        canvasContext.fillRect(leftTowerX - towerWidth * 0.5, towerTopY, towerWidth, waterY + height * 0.1 - towerTopY);
        canvasContext.fillRect(rightTowerX - towerWidth * 0.5, towerTopY, towerWidth, waterY + height * 0.1 - towerTopY);
        canvasContext.fillRect(0, deckY, width, height * 0.025);
        for (let light = 0; light < 12; light++) {
            const lightX = ((light / 12 + localTime * 0.55) % 1) * width;
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.85);
            canvasContext.beginPath();
            canvasContext.arc(lightX, deckY - 3, 2.8, 0, Math.PI * 2);
            canvasContext.fill();
            canvasContext.fillStyle = hexToRgba(palette.accent, 0.2);
            canvasContext.fillRect(lightX - 2, waterY, 4, height * 0.16);
        }
        drawRainOverlay(canvasContext, width, height, palette, localTime, Math.max(0.55, weatherIntensity), sceneSeed + 83);
    }

    function renderCorridorLights(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.fillRect(0, 0, width, height);
        const vanishX = width * 0.5;
        const vanishY = height * 0.5;
        const portalWidth = width * 0.1;
        const portalHeight = height * 0.18;
        const portalGlow = canvasContext.createRadialGradient(vanishX, vanishY, 4, vanishX, vanishY, width * 0.42);
        portalGlow.addColorStop(0, hexToRgba(palette.accent, 0.82));
        portalGlow.addColorStop(0.38, hexToRgba(palette.horizon, 0.3));
        portalGlow.addColorStop(1, hexToRgba(palette.silhouette, 0));
        canvasContext.fillStyle = portalGlow;
        canvasContext.fillRect(0, 0, width, height);
        canvasContext.strokeStyle = hexToRgba(palette.bottom, 0.72);
        canvasContext.lineWidth = 2;
        canvasContext.beginPath();
        canvasContext.moveTo(0, 0);
        canvasContext.lineTo(vanishX - portalWidth * 0.5, vanishY - portalHeight * 0.5);
        canvasContext.moveTo(width, 0);
        canvasContext.lineTo(vanishX + portalWidth * 0.5, vanishY - portalHeight * 0.5);
        canvasContext.moveTo(0, height);
        canvasContext.lineTo(vanishX - portalWidth * 0.5, vanishY + portalHeight * 0.5);
        canvasContext.moveTo(width, height);
        canvasContext.lineTo(vanishX + portalWidth * 0.5, vanishY + portalHeight * 0.5);
        canvasContext.stroke();
        const ribCount = 9;
        for (let rib = 0; rib < ribCount; rib++) {
            const raw = (rib / ribCount + localTime * 0.9) % 1;
            const scale = lerp(0.1, 1.0, raw * raw);
            const rectWidth = width * scale;
            const rectHeight = height * scale;
            const left = vanishX - rectWidth * 0.5;
            const top = vanishY - rectHeight * 0.5;
            canvasContext.strokeStyle = hexToRgba(palette.bottom, 0.35 + scale * 0.5);
            canvasContext.lineWidth = 1.5 + scale * 4;
            canvasContext.strokeRect(left, top, rectWidth, rectHeight);
            const lampWidth = rectWidth * 0.36;
            const lampHeight = Math.max(2, scale * 9);
            const brightness = 0.4 + 0.6 * Math.abs(Math.sin(localTime * 8 + rib * 0.8));
            canvasContext.fillStyle = hexToRgba(palette.accent, brightness);
            canvasContext.fillRect(vanishX - lampWidth * 0.5, top + lampHeight * 0.5, lampWidth, lampHeight);
            canvasContext.fillStyle = hexToRgba(palette.accent, brightness * 0.14);
            canvasContext.fillRect(vanishX - lampWidth * 0.45, top + rectHeight - lampHeight * 1.4, lampWidth * 0.9, lampHeight);
        }
        canvasContext.fillStyle = hexToRgba(palette.text, 0.88);
        canvasContext.fillRect(vanishX - portalWidth * 0.32, vanishY - portalHeight * 0.36, portalWidth * 0.64, portalHeight * 0.72);
        const moteCount = Math.round(14 + weatherIntensity * 14);
        for (let mote = 0; mote < moteCount; mote++) {
            const moteX = generator() * width;
            const moteY = (generator() * height + localTime * 40) % height;
            canvasContext.fillStyle = hexToRgba(palette.text, 0.25);
            canvasContext.beginPath();
            canvasContext.arc(moteX, moteY, 1.5 + generator() * 1.5, 0, Math.PI * 2);
            canvasContext.fill();
        }
    }

    function renderHarborFog(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.62);
        const waterY = height * 0.64;
        canvasContext.fillStyle = mixHex(palette.bottom, palette.silhouette, 0.5);
        canvasContext.fillRect(0, waterY, width, height - waterY);
        canvasContext.fillStyle = palette.silhouette;
        for (let crane = 0; crane < 3; crane++) {
            const craneX = width * (0.16 + crane * 0.22);
            const towerHeight = height * (0.34 - crane * 0.04);
            const towerTop = waterY - towerHeight;
            canvasContext.strokeStyle = mixHex(palette.bottom, palette.silhouette, 0.68);
            canvasContext.lineWidth = 4;
            canvasContext.beginPath();
            canvasContext.moveTo(craneX - 14, waterY);
            canvasContext.lineTo(craneX, towerTop);
            canvasContext.lineTo(craneX + 14, waterY);
            canvasContext.moveTo(craneX - width * 0.06, towerTop + 8);
            canvasContext.lineTo(craneX + width * 0.16, towerTop - height * 0.06);
            canvasContext.stroke();
            canvasContext.lineWidth = 1.5;
            canvasContext.beginPath();
            canvasContext.moveTo(craneX, towerTop - height * 0.04);
            canvasContext.lineTo(craneX + width * 0.16, towerTop - height * 0.06);
            canvasContext.stroke();
        }
        const shipX = width * (0.56 + (localTime - 0.5) * 0.04);
        canvasContext.fillStyle = palette.silhouette;
        canvasContext.beginPath();
        canvasContext.moveTo(shipX - width * 0.16, waterY);
        canvasContext.lineTo(shipX + width * 0.18, waterY);
        canvasContext.lineTo(shipX + width * 0.22, waterY - height * 0.06);
        canvasContext.lineTo(shipX - width * 0.14, waterY - height * 0.05);
        canvasContext.closePath();
        canvasContext.fill();
        canvasContext.fillRect(shipX - width * 0.08, waterY - height * 0.13, width * 0.07, height * 0.08);
        for (let stack = 0; stack < 5; stack++) {
            canvasContext.fillStyle = stack % 2 === 0 ? mixHex(palette.horizon, palette.silhouette, 0.62) : palette.silhouette;
            canvasContext.fillRect(shipX + width * 0.01 + stack * width * 0.032, waterY - height * 0.085, width * 0.029, height * 0.035);
        }
        canvasContext.fillStyle = palette.accent;
        canvasContext.beginPath();
        canvasContext.arc(shipX - width * 0.045, waterY - height * 0.11, 3, 0, Math.PI * 2);
        canvasContext.fill();
        const buoyBlink = Math.sin(localTime * 8) > 0 ? 0.95 : 0.25;
        canvasContext.fillStyle = hexToRgba(palette.accent, buoyBlink);
        canvasContext.beginPath();
        canvasContext.arc(width * 0.22, waterY + height * 0.14, 3.5, 0, Math.PI * 2);
        canvasContext.fill();
        for (let band = 0; band < 4; band++) {
            const fogY = height * (0.48 + band * 0.09);
            const fogX = ((generator() * width + width * 1.4 + localTime * width * 0.08 * (band % 2 === 0 ? 1 : -1)) % (width * 1.4)) - width * 0.2;
            canvasContext.fillStyle = hexToRgba(palette.horizon, 0.18 + weatherIntensity * 0.12);
            canvasContext.beginPath();
            canvasContext.ellipse(fogX, fogY, width * 0.48, height * 0.065, 0, 0, Math.PI * 2);
            canvasContext.fill();
        }
    }

    function renderSnowPeaks(canvasContext, width, height, palette, localTime, weatherIntensity, sceneSeed) {
        const generator = createSeededRandom(sceneSeed);
        drawSky(canvasContext, width, height, palette, 0.62);
        for (let peakIndex = 0; peakIndex < 5; peakIndex++) {
            const peakX = width * (0.08 + peakIndex * 0.22 + (generator() - 0.5) * 0.06);
            const peakY = height * (0.24 + generator() * 0.18);
            const span = width * (0.22 + generator() * 0.14);
            canvasContext.fillStyle = mixHex(palette.bottom, palette.silhouette, 0.42);
            canvasContext.beginPath();
            canvasContext.moveTo(peakX - span, height);
            canvasContext.lineTo(peakX, peakY);
            canvasContext.lineTo(peakX + span, height);
            canvasContext.closePath();
            canvasContext.fill();
            canvasContext.fillStyle = hexToRgba(palette.text, 0.34);
            canvasContext.beginPath();
            canvasContext.moveTo(peakX, peakY);
            canvasContext.lineTo(peakX - span * 0.28, lerp(peakY, height, 0.36));
            canvasContext.lineTo(peakX - span * 0.04, lerp(peakY, height, 0.25));
            canvasContext.closePath();
            canvasContext.fill();
            canvasContext.fillStyle = hexToRgba(palette.silhouette, 0.45);
            canvasContext.beginPath();
            canvasContext.moveTo(peakX, peakY);
            canvasContext.lineTo(peakX + span, height);
            canvasContext.lineTo(peakX + span * 0.08, height);
            canvasContext.closePath();
            canvasContext.fill();
        }
        const mistGradient = canvasContext.createLinearGradient(0, height * 0.62, 0, height);
        mistGradient.addColorStop(0, hexToRgba(palette.text, 0));
        mistGradient.addColorStop(0.5, hexToRgba(palette.text, 0.18));
        mistGradient.addColorStop(1, hexToRgba(palette.silhouette, 0.55));
        canvasContext.fillStyle = mistGradient;
        canvasContext.fillRect(0, height * 0.62, width, height * 0.38);
        drawSnowOverlay(canvasContext, width, height, palette, localTime, Math.max(0.5, weatherIntensity), sceneSeed + 97);
    }

    function drawRainOverlay(canvasContext, width, height, palette, localTime, intensity, seedValue) {
        if (intensity <= 0.05) {
            return;
        }
        const generator = createSeededRandom(seedValue);
        const dropCount = Math.round(intensity * 90);
        canvasContext.strokeStyle = hexToRgba(palette.text, 0.22 + intensity * 0.14);
        canvasContext.lineWidth = 1.1;
        canvasContext.beginPath();
        for (let drop = 0; drop < dropCount; drop++) {
            const startX = (generator() * width + localTime * 120) % width;
            const startY = (generator() * height + localTime * height * 2.1) % height;
            const streak = 14 + generator() * 20;
            canvasContext.moveTo(startX, startY);
            canvasContext.lineTo(startX - streak * 0.24, startY + streak);
        }
        canvasContext.stroke();
    }

    function drawSnowOverlay(canvasContext, width, height, palette, localTime, intensity, seedValue) {
        if (intensity <= 0.05) {
            return;
        }
        const generator = createSeededRandom(seedValue);
        const flakeCount = Math.round(intensity * 75);
        for (let flake = 0; flake < flakeCount; flake++) {
            const baseX = generator() * width;
            const driftX = (baseX + Math.sin(localTime * 4 + flake) * 18 + localTime * 90) % width;
            const driftY = (generator() * height + localTime * height * (0.45 + (flake % 4) * 0.14)) % height;
            const radius = 1 + generator() * 2.2;
            canvasContext.fillStyle = hexToRgba(palette.text, 0.45 + generator() * 0.4);
            canvasContext.beginPath();
            canvasContext.arc(driftX, driftY, radius, 0, Math.PI * 2);
            canvasContext.fill();
        }
    }

    function renderSceneByType(canvasContext, width, height, scene, palette, localTime) {
        const zoom = lerp(scene.cameraStartZoom || 1.0, scene.cameraEndZoom || 1.12, easeInOutQuad(localTime));
        const panX = (scene.cameraPanX || 0) * (localTime - 0.5) * width;
        const panY = (scene.cameraPanY || 0) * (localTime - 0.5) * height;
        canvasContext.save();
        canvasContext.translate(width * 0.5 + panX, height * 0.5 + panY);
        canvasContext.scale(zoom, zoom);
        canvasContext.translate(-width * 0.5, -height * 0.5);
        const intensity = clamp(scene.weatherIntensity || 0.5, 0.1, 1.0);
        const seedOffset = scene.seedOffset || 101;
        switch (scene.sceneType) {
            case "city_skyline":
                renderCitySkyline(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "ocean_lighthouse":
                renderOceanLighthouse(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "alpine_ridge":
                renderAlpineRidge(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "orbital_planet":
                renderOrbitalPlanet(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "night_highway":
                renderNightHighway(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "misty_forest":
                renderMistyForest(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "radar_console":
                renderRadarConsole(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "desert_dunes":
                renderDesertDunes(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "storm_bridge":
                renderStormBridge(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "corridor_lights":
                renderCorridorLights(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "harbor_fog":
                renderHarborFog(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            case "snow_peaks":
                renderSnowPeaks(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
            default:
                renderCitySkyline(canvasContext, width, height, palette, localTime, intensity, seedOffset);
                break;
        }
        canvasContext.restore();
    }

    function drawCinemaFrame(canvasContext, width, height) {
        const vignette = canvasContext.createRadialGradient(
            width * 0.5,
            height * 0.5,
            width * 0.28,
            width * 0.5,
            height * 0.5,
            width * 0.68);
        vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
        vignette.addColorStop(1, "rgba(9, 11, 16, 0.55)");
        canvasContext.fillStyle = vignette;
        canvasContext.fillRect(0, 0, width, height);
        const barHeight = Math.round(height * 0.095);
        canvasContext.fillStyle = "#090b10";
        canvasContext.fillRect(0, 0, width, barHeight);
        canvasContext.fillRect(0, height - barHeight, width, barHeight);
    }

    function fitFontSize(canvasContext, text, baseSize, maxWidth, fontWeight) {
        let size = baseSize;
        while (size > 14) {
            canvasContext.font = `${fontWeight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
            if (canvasContext.measureText(text).width <= maxWidth) {
                return size;
            }
            size -= 2;
        }
        return size;
    }

    function drawIntertitle(canvasContext, width, height, palette, text, subtitle, typographyStyle, progress, isMainTitle) {
        if (!text || progress <= 0 || progress >= 1) {
            return;
        }
        const enter = clamp(progress / 0.22, 0, 1);
        const exit = isMainTitle ? 1 : clamp((1 - progress) / 0.16, 0, 1);
        const visibility = Math.min(easeOutCubic(enter), exit);
        canvasContext.save();
        const scrim = canvasContext.createLinearGradient(0, height * 0.25, 0, height * 0.78);
        scrim.addColorStop(0, "rgba(9, 11, 16, 0)");
        scrim.addColorStop(0.5, `rgba(9, 11, 16, ${(visibility * (isMainTitle ? 0.62 : 0.45)).toFixed(3)})`);
        scrim.addColorStop(1, "rgba(9, 11, 16, 0)");
        canvasContext.fillStyle = scrim;
        canvasContext.fillRect(0, height * 0.25, width, height * 0.53);
        const baseFontSize = Math.round(width * (isMainTitle ? 0.072 : 0.042));
        const fontSize = fitFontSize(canvasContext, text, baseFontSize, width * 0.82, isMainTitle ? "700" : "600");
        canvasContext.textAlign = "center";
        canvasContext.textBaseline = "middle";
        canvasContext.globalAlpha = visibility;
        let displayText = text;
        let offsetY = 0;
        let scale = 1;
        if (typographyStyle === "typewriter") {
            const visibleLength = Math.max(1, Math.round(text.length * clamp(progress / 0.48, 0, 1)));
            displayText = text.substring(0, visibleLength);
        } else if (typographyStyle === "slide_mask") {
            offsetY = (1 - easeOutCubic(enter)) * height * 0.06;
        } else if (typographyStyle === "zoom_impact") {
            scale = lerp(1.3, 1.0, easeOutCubic(enter));
        } else if (typographyStyle === "split_reveal") {
            canvasContext.beginPath();
            const halfReveal = width * 0.48 * easeOutCubic(enter);
            canvasContext.rect(width * 0.5 - halfReveal, 0, halfReveal * 2, height);
            canvasContext.clip();
        }
        canvasContext.translate(width * 0.5, height * 0.5 + offsetY);
        canvasContext.scale(scale, scale);
        canvasContext.font = `${isMainTitle ? "700" : "600"} ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
        canvasContext.fillStyle = "rgba(0, 0, 0, 0.55)";
        canvasContext.fillText(displayText, 0, (subtitle ? -fontSize * 0.14 : 0) + 2);
        canvasContext.fillStyle = palette.text;
        canvasContext.fillText(displayText, 0, subtitle ? -fontSize * 0.14 : 0);
        if (subtitle) {
            const subtitleSize = Math.max(12, Math.round(width * 0.024));
            canvasContext.font = `600 ${subtitleSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
            canvasContext.fillStyle = palette.accent;
            canvasContext.fillText(subtitle.toUpperCase(), 0, fontSize * 0.68);
        }
        if (typographyStyle === "tracking_expand" && isMainTitle) {
            const lineWidth = width * 0.24 * easeOutCubic(enter);
            canvasContext.fillStyle = palette.accent;
            canvasContext.fillRect(-lineWidth * 0.5, fontSize * 0.42, lineWidth, 2.5);
        }
        canvasContext.restore();
    }

    function drawFreezeFrame(canvas, blueprint) {
        if (!canvas || !blueprint || !blueprint.scenes || blueprint.scenes.length === 0) {
            return;
        }
        const dimensions = prepareCanvas(canvas);
        const canvasContext = canvas.getContext("2d");
        if (!canvasContext) {
            return;
        }
        const palette = getPalette(blueprint);
        renderSceneByType(canvasContext, dimensions.width, dimensions.height, blueprint.scenes[0], palette, 0.42);
        const scrim = canvasContext.createLinearGradient(0, dimensions.height * 0.42, 0, dimensions.height);
        scrim.addColorStop(0, "rgba(9, 11, 16, 0)");
        scrim.addColorStop(1, "rgba(9, 11, 16, 0.72)");
        canvasContext.fillStyle = scrim;
        canvasContext.fillRect(0, dimensions.height * 0.42, dimensions.width, dimensions.height * 0.58);
        drawCinemaFrame(canvasContext, dimensions.width, dimensions.height);
        const titleText = blueprint.titleText || "";
        const titleSize = fitFontSize(canvasContext, titleText, Math.round(dimensions.width * 0.068), dimensions.width * 0.84, "700");
        canvasContext.textAlign = "center";
        canvasContext.textBaseline = "middle";
        canvasContext.font = `700 ${titleSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
        canvasContext.fillStyle = "rgba(0, 0, 0, 0.6)";
        canvasContext.fillText(titleText, dimensions.width * 0.5, dimensions.height * 0.68 + 2);
        canvasContext.fillStyle = palette.text;
        canvasContext.fillText(titleText, dimensions.width * 0.5, dimensions.height * 0.68);
        if (blueprint.subtitleText) {
            const subSize = Math.max(11, Math.round(dimensions.width * 0.024));
            canvasContext.font = `600 ${subSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
            canvasContext.fillStyle = palette.accent;
            canvasContext.fillText(blueprint.subtitleText.toUpperCase(), dimensions.width * 0.5, dimensions.height * 0.79);
        }
    }

    function stopAudio() {
        for (let index = 0; index < audioEngine.timers.length; index++) {
            clearTimeout(audioEngine.timers[index]);
        }
        audioEngine.timers = [];
        for (let index = 0; index < audioEngine.activeNodes.length; index++) {
            const node = audioEngine.activeNodes[index];
            try {
                if (typeof node.stop === "function") {
                    node.stop();
                }
                node.disconnect();
            } catch {
            }
        }
        audioEngine.activeNodes = [];
        if (audioEngine.audioContext) {
            const contextToClose = audioEngine.audioContext;
            audioEngine.audioContext = null;
            audioEngine.masterGain = null;
            contextToClose.close().catch(() => {
            });
        }
    }

    function startAudio(blueprint) {
        stopAudio();
        const AudioConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioConstructor) {
            return;
        }
        let audioContext = null;
        try {
            audioContext = new AudioConstructor();
        } catch {
            return;
        }
        if (audioContext.state === "suspended") {
            audioContext.resume().catch(() => {
            });
        }
        const durationSeconds = blueprint.durationSeconds || 8;
        const baseFrequency = blueprint.baseFrequencyHertz || 65.41;
        const scale = Array.isArray(blueprint.scaleIntervals) && blueprint.scaleIntervals.length > 0
            ? blueprint.scaleIntervals
            : [0, 3, 5, 7, 10];
        const tempo = clamp(blueprint.tempoBeatsPerMinute || 100, 60, 150);
        const beatSeconds = 60 / tempo;
        const masterGain = audioContext.createGain();
        masterGain.gain.setValueAtTime(audioEngine.soundEnabled ? 0.3 : 0.0, audioContext.currentTime);
        masterGain.connect(audioContext.destination);
        audioEngine.audioContext = audioContext;
        audioEngine.masterGain = masterGain;
        const now = audioContext.currentTime;
        const droneFilter = audioContext.createBiquadFilter();
        droneFilter.type = "lowpass";
        droneFilter.frequency.setValueAtTime(220, now);
        droneFilter.frequency.exponentialRampToValueAtTime(640, now + durationSeconds * 0.72);
        droneFilter.connect(masterGain);
        const droneGain = audioContext.createGain();
        droneGain.gain.setValueAtTime(0.001, now);
        droneGain.gain.linearRampToValueAtTime(0.24, now + 0.6);
        droneGain.gain.setValueAtTime(0.22, now + durationSeconds * 0.74);
        droneGain.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);
        droneGain.connect(droneFilter);
        const droneOscA = audioContext.createOscillator();
        droneOscA.type = "sawtooth";
        droneOscA.frequency.setValueAtTime(baseFrequency, now);
        droneOscA.connect(droneGain);
        const droneOscB = audioContext.createOscillator();
        droneOscB.type = "triangle";
        droneOscB.frequency.setValueAtTime(baseFrequency * 1.503, now);
        droneOscB.connect(droneGain);
        droneOscA.start(now);
        droneOscB.start(now);
        droneOscA.stop(now + durationSeconds);
        droneOscB.stop(now + durationSeconds);
        audioEngine.activeNodes.push(droneOscA, droneOscB, droneGain, droneFilter);
        const generator = createSeededRandom(blueprint.percussionSeed || 13);
        const totalBeats = Math.floor((durationSeconds * 0.74) / beatSeconds);
        for (let beat = 0; beat < totalBeats; beat++) {
            const beatTime = now + beat * beatSeconds;
            const interval = scale[beat % scale.length];
            const frequency = baseFrequency * Math.pow(2, interval / 12);
            const bassOsc = audioContext.createOscillator();
            bassOsc.type = "sine";
            bassOsc.frequency.setValueAtTime(frequency, beatTime);
            const bassGain = audioContext.createGain();
            bassGain.gain.setValueAtTime(0.001, beatTime);
            bassGain.gain.linearRampToValueAtTime(0.28, beatTime + 0.02);
            bassGain.gain.exponentialRampToValueAtTime(0.001, beatTime + beatSeconds * 0.85);
            bassOsc.connect(bassGain);
            bassGain.connect(masterGain);
            bassOsc.start(beatTime);
            bassOsc.stop(beatTime + beatSeconds * 0.9);
            audioEngine.activeNodes.push(bassOsc, bassGain);
            if (beat >= 2 && generator() > 0.25) {
                const tickOsc = audioContext.createOscillator();
                tickOsc.type = "triangle";
                tickOsc.frequency.setValueAtTime(frequency * 4, beatTime + beatSeconds * 0.5);
                const tickGain = audioContext.createGain();
                tickGain.gain.setValueAtTime(0.001, beatTime + beatSeconds * 0.5);
                tickGain.gain.linearRampToValueAtTime(0.08, beatTime + beatSeconds * 0.51);
                tickGain.gain.exponentialRampToValueAtTime(0.001, beatTime + beatSeconds * 0.75);
                tickOsc.connect(tickGain);
                tickGain.connect(masterGain);
                tickOsc.start(beatTime + beatSeconds * 0.5);
                tickOsc.stop(beatTime + beatSeconds * 0.8);
                audioEngine.activeNodes.push(tickOsc, tickGain);
            }
        }
        const hitTime = now + durationSeconds * 0.75;
        const riserOsc = audioContext.createOscillator();
        riserOsc.type = "sawtooth";
        riserOsc.frequency.setValueAtTime(baseFrequency * 2, now + durationSeconds * 0.45);
        riserOsc.frequency.exponentialRampToValueAtTime(baseFrequency * 6, hitTime);
        const riserGain = audioContext.createGain();
        riserGain.gain.setValueAtTime(0.001, now + durationSeconds * 0.45);
        riserGain.gain.exponentialRampToValueAtTime(0.14, hitTime - 0.02);
        riserGain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.08);
        riserOsc.connect(riserGain);
        riserGain.connect(masterGain);
        riserOsc.start(now + durationSeconds * 0.45);
        riserOsc.stop(hitTime + 0.1);
        audioEngine.activeNodes.push(riserOsc, riserGain);
        const boomOsc = audioContext.createOscillator();
        boomOsc.type = "sine";
        boomOsc.frequency.setValueAtTime(120, hitTime);
        boomOsc.frequency.exponentialRampToValueAtTime(34, hitTime + 0.9);
        const boomGain = audioContext.createGain();
        boomGain.gain.setValueAtTime(0.001, hitTime);
        boomGain.gain.linearRampToValueAtTime(0.62, hitTime + 0.02);
        boomGain.gain.exponentialRampToValueAtTime(0.001, hitTime + 1.4);
        boomOsc.connect(boomGain);
        boomGain.connect(masterGain);
        boomOsc.start(hitTime);
        boomOsc.stop(hitTime + 1.5);
        audioEngine.activeNodes.push(boomOsc, boomGain);
        const bufferLength = Math.floor(audioContext.sampleRate * 0.45);
        const noiseBuffer = audioContext.createBuffer(1, bufferLength, audioContext.sampleRate);
        const channel = noiseBuffer.getChannelData(0);
        for (let sample = 0; sample < bufferLength; sample++) {
            channel[sample] = (generator() * 2 - 1) * Math.pow(1 - sample / bufferLength, 2.2);
        }
        const noiseSource = audioContext.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        const noiseFilter = audioContext.createBiquadFilter();
        noiseFilter.type = "bandpass";
        noiseFilter.frequency.setValueAtTime(600, hitTime);
        const noiseGain = audioContext.createGain();
        noiseGain.gain.setValueAtTime(0.32, hitTime);
        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(masterGain);
        noiseSource.start(hitTime);
        audioEngine.activeNodes.push(noiseSource, noiseFilter, noiseGain);
    }

    function ensurePreviousBuffer(width, height) {
        if (!playbackState.previousBuffer) {
            playbackState.previousBuffer = document.createElement("canvas");
        }
        if (playbackState.previousBuffer.width !== width || playbackState.previousBuffer.height !== height) {
            playbackState.previousBuffer.width = width;
            playbackState.previousBuffer.height = height;
        }
        return playbackState.previousBuffer;
    }

    function renderPlaybackFrame(timestamp) {
        if (!playbackState.canvas || !playbackState.blueprint) {
            return;
        }
        const blueprint = playbackState.blueprint;
        const scenes = blueprint.scenes;
        const durationMilliseconds = Math.max(4, blueprint.durationSeconds || 8) * 1000;
        const elapsed = timestamp - playbackState.startTimestamp;
        const overallProgress = clamp(elapsed / durationMilliseconds, 0, 1);
        const dimensions = prepareCanvas(playbackState.canvas);
        const canvasContext = playbackState.canvas.getContext("2d");
        if (!canvasContext) {
            return;
        }
        const palette = getPalette(blueprint);
        const sceneCount = scenes.length;
        const sceneSpan = 1 / sceneCount;
        const rawIndex = Math.min(sceneCount - 1, Math.floor(overallProgress / sceneSpan));
        const localProgress = clamp((overallProgress - rawIndex * sceneSpan) / sceneSpan, 0, 1);
        const activeScene = scenes[rawIndex];
        const transitionFraction = 0.22;
        if (rawIndex > 0 && localProgress < transitionFraction) {
            const transitionProgress = localProgress / transitionFraction;
            const bufferCanvas = ensurePreviousBuffer(dimensions.width, dimensions.height);
            const bufferContext = bufferCanvas.getContext("2d");
            if (bufferContext) {
                renderSceneByType(bufferContext, dimensions.width, dimensions.height, scenes[rawIndex - 1], palette, 1.0);
                canvasContext.drawImage(bufferCanvas, 0, 0);
            }
            if (activeScene.transitionStyle === "cross_fade") {
                canvasContext.save();
                canvasContext.globalAlpha = easeInOutQuad(transitionProgress);
                renderSceneByType(canvasContext, dimensions.width, dimensions.height, activeScene, palette, localProgress);
                canvasContext.restore();
            } else if (activeScene.transitionStyle === "shutter_wipe") {
                const wipeX = dimensions.width * easeOutCubic(transitionProgress);
                canvasContext.save();
                canvasContext.beginPath();
                canvasContext.rect(0, 0, wipeX, dimensions.height);
                canvasContext.clip();
                renderSceneByType(canvasContext, dimensions.width, dimensions.height, activeScene, palette, localProgress);
                canvasContext.restore();
            } else if (activeScene.transitionStyle === "iris_open") {
                const maxRadius = Math.hypot(dimensions.width, dimensions.height) * 0.55;
                canvasContext.save();
                canvasContext.beginPath();
                canvasContext.arc(dimensions.width * 0.5, dimensions.height * 0.5, maxRadius * easeOutCubic(transitionProgress), 0, Math.PI * 2);
                canvasContext.clip();
                renderSceneByType(canvasContext, dimensions.width, dimensions.height, activeScene, palette, localProgress);
                canvasContext.restore();
            } else {
                renderSceneByType(canvasContext, dimensions.width, dimensions.height, activeScene, palette, localProgress);
                canvasContext.fillStyle = hexToRgba(palette.text, (1 - transitionProgress) * 0.72);
                canvasContext.fillRect(0, 0, dimensions.width, dimensions.height);
            }
        } else {
            renderSceneByType(canvasContext, dimensions.width, dimensions.height, activeScene, palette, localProgress);
            if (rawIndex === 0 && localProgress < 0.2) {
                const openProgress = localProgress / 0.2;
                canvasContext.fillStyle = hexToRgba("#090b10", 1 - easeOutCubic(openProgress));
                canvasContext.fillRect(0, 0, dimensions.width, dimensions.height);
            }
        }
        if (rawIndex === 0) {
            drawIntertitle(canvasContext, dimensions.width, dimensions.height, palette, blueprint.leadInText, "", blueprint.typographyStyle, (localProgress - 0.16) / 0.68, false);
        } else if (rawIndex === 1) {
            drawIntertitle(canvasContext, dimensions.width, dimensions.height, palette, blueprint.starringText, "", blueprint.typographyStyle, (localProgress - 0.16) / 0.68, false);
        } else if (rawIndex === 2) {
            drawIntertitle(canvasContext, dimensions.width, dimensions.height, palette, blueprint.directedByText, "", blueprint.typographyStyle, (localProgress - 0.16) / 0.68, false);
        } else {
            drawIntertitle(canvasContext, dimensions.width, dimensions.height, palette, blueprint.titleText, blueprint.subtitleText, blueprint.typographyStyle, clamp((localProgress - 0.08) / 0.92, 0, 0.99), true);
        }
        drawCinemaFrame(canvasContext, dimensions.width, dimensions.height);
        if (typeof playbackState.onProgress === "function") {
            playbackState.onProgress(Math.round(overallProgress * 100));
        }
        if (overallProgress < 1) {
            playbackState.animationFrameId = requestAnimationFrame(renderPlaybackFrame);
        } else {
            const endedCallback = playbackState.onEnded;
            stopAudio();
            playbackState.animationFrameId = 0;
            playbackState.canvas = null;
            playbackState.blueprint = null;
            playbackState.onProgress = null;
            playbackState.onEnded = null;
            if (typeof endedCallback === "function") {
                endedCallback();
            }
        }
    }

    function stopPlayback(restoreFreezeFrame) {
        if (playbackState.animationFrameId !== 0) {
            cancelAnimationFrame(playbackState.animationFrameId);
            playbackState.animationFrameId = 0;
        }
        stopAudio();
        const previousCanvas = playbackState.canvas;
        const previousBlueprint = playbackState.blueprint;
        playbackState.canvas = null;
        playbackState.blueprint = null;
        playbackState.onProgress = null;
        playbackState.onEnded = null;
        if (restoreFreezeFrame && previousCanvas && previousBlueprint) {
            drawFreezeFrame(previousCanvas, previousBlueprint);
        }
    }

    function startPlayback(canvas, blueprint, options) {
        stopPlayback(true);
        if (!canvas || !blueprint || !Array.isArray(blueprint.scenes) || blueprint.scenes.length === 0) {
            return;
        }
        playbackState.canvas = canvas;
        playbackState.blueprint = blueprint;
        playbackState.startTimestamp = performance.now();
        playbackState.onProgress = options && options.onProgress ? options.onProgress : null;
        playbackState.onEnded = options && options.onEnded ? options.onEnded : null;
        startAudio(blueprint);
        playbackState.animationFrameId = requestAnimationFrame(renderPlaybackFrame);
    }

    function setSoundEnabled(enabled) {
        audioEngine.soundEnabled = Boolean(enabled);
        if (audioEngine.masterGain && audioEngine.audioContext) {
            audioEngine.masterGain.gain.setTargetAtTime(audioEngine.soundEnabled ? 0.3 : 0.0, audioEngine.audioContext.currentTime, 0.04);
        }
    }

    function isSoundEnabled() {
        return audioEngine.soundEnabled;
    }

    function getActiveCanvas() {
        return playbackState.canvas;
    }

    window.TrailerPlayer = {
        drawFreezeFrame: drawFreezeFrame,
        startPlayback: startPlayback,
        stopPlayback: stopPlayback,
        setSoundEnabled: setSoundEnabled,
        isSoundEnabled: isSoundEnabled,
        getActiveCanvas: getActiveCanvas
    };
})();
