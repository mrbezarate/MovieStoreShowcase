using MovieStoreShowcase.Models;

namespace MovieStoreShowcase.Services
{
    public class TrailerBlueprintGenerator
    {
        private static readonly string[] SceneTypes = new string[]
        {
            "city_skyline",
            "ocean_lighthouse",
            "alpine_ridge",
            "orbital_planet",
            "night_highway",
            "misty_forest",
            "radar_console",
            "desert_dunes",
            "storm_bridge",
            "corridor_lights",
            "harbor_fog",
            "snow_peaks"
        };

        private static readonly string[] TransitionStyles = new string[]
        {
            "cut_flash",
            "cross_fade",
            "shutter_wipe",
            "iris_open"
        };

        private static readonly string[] TypographyStyles = new string[]
        {
            "tracking_expand",
            "slide_mask",
            "typewriter",
            "zoom_impact",
            "split_reveal"
        };

        private static readonly string[][] Palettes = new string[][]
        {
            new string[] { "#161d29", "#3c2a24", "#c96f3c", "#0f141c", "#e88b4c", "#f4f1ea" },
            new string[] { "#17313d", "#335861", "#9fb8ad", "#102027", "#e0a458", "#f7f5ee" },
            new string[] { "#27435c", "#6c91a6", "#ebd2a2", "#1a2836", "#e07a3f", "#ffffff" },
            new string[] { "#20242c", "#4b4e57", "#b59a7a", "#14171c", "#d9a773", "#f3f1ed" },
            new string[] { "#0b1926", "#1d3b4f", "#5fa3a8", "#071019", "#7cd4c8", "#eef7f6" },
            new string[] { "#121820", "#26323d", "#5e7280", "#090d12", "#d95d39", "#f2f4f7" },
            new string[] { "#1a2433", "#344a5e", "#8fa4b8", "#0e151f", "#d6c37a", "#f4f6f8" },
            new string[] { "#23394f", "#597e94", "#f0c891", "#162433", "#f08c4b", "#fffaf2" },
            new string[] { "#18181b", "#2d3138", "#707885", "#0c0d0f", "#c94a38", "#f2f2f2" },
            new string[] { "#2a333c", "#505d69", "#a3b1bd", "#1b2229", "#c8a96e", "#f4f6f7" },
            new string[] { "#3b241d", "#7a442d", "#e0a569", "#24140f", "#f0b65e", "#fff6e9" },
            new string[] { "#1d2226", "#423a35", "#9c745b", "#101316", "#e06c38", "#f5efe9" }
        };

        private static readonly int[][] ScaleOptions = new int[][]
        {
            new int[] { 0, 2, 3, 7, 10 },
            new int[] { 0, 3, 5, 7, 10 },
            new int[] { 0, 2, 4, 7, 9 },
            new int[] { 0, 2, 3, 5, 7, 8 },
            new int[] { 0, 1, 5, 7, 8 },
            new int[] { 0, 2, 5, 7, 9, 10 }
        };

        private static readonly double[] RootFrequencies = new double[]
        {
            55.0,
            61.74,
            65.41,
            73.42,
            82.41,
            87.31,
            98.0,
            110.0
        };

        private static readonly int[] TempoBases = new int[]
        {
            122,
            106,
            112,
            74,
            96,
            102,
            84,
            110,
            94,
            78,
            88,
            126
        };

        public TrailerBlueprint GenerateBlueprint(
            Random randomGenerator,
            LocaleDefinition definition,
            int genreIndex,
            string title,
            int year,
            string genre,
            List<string> actors,
            string director)
        {
            int durationSeconds = randomGenerator.Next(7, 10);
            string[] palette = Palettes[Math.Abs(genreIndex) % Palettes.Length];
            List<string> selectedSceneTypes = SelectDistinctScenes(randomGenerator, 4);
            List<TrailerScene> scenes = new List<TrailerScene>();
            for (int sceneIndex = 0; sceneIndex < selectedSceneTypes.Count; sceneIndex++)
            {
                bool zoomIn = randomGenerator.Next(0, 2) == 0;
                double startZoom = zoomIn ? 1.0 + randomGenerator.NextDouble() * 0.06 : 1.16 + randomGenerator.NextDouble() * 0.08;
                double endZoom = zoomIn ? 1.14 + randomGenerator.NextDouble() * 0.12 : 1.01 + randomGenerator.NextDouble() * 0.05;
                double panX = (randomGenerator.NextDouble() - 0.5) * 0.10;
                double panY = (randomGenerator.NextDouble() - 0.5) * 0.06;
                double weatherIntensity = 0.25 + randomGenerator.NextDouble() * 0.75;
                string transitionStyle = sceneIndex == 0
                    ? "iris_open"
                    : TransitionStyles[randomGenerator.Next(0, TransitionStyles.Length)];
                scenes.Add(new TrailerScene
                {
                    SceneType = selectedSceneTypes[sceneIndex],
                    CameraStartZoom = Math.Round(startZoom, 3),
                    CameraEndZoom = Math.Round(endZoom, 3),
                    CameraPanX = Math.Round(panX, 3),
                    CameraPanY = Math.Round(panY, 3),
                    WeatherIntensity = Math.Round(weatherIntensity, 3),
                    TransitionStyle = transitionStyle,
                    SeedOffset = randomGenerator.Next(1, 100000)
                });
            }
            string leadIn = definition.IntertitleLeadIns.Count > 0
                ? definition.IntertitleLeadIns[randomGenerator.Next(0, definition.IntertitleLeadIns.Count)]
                : string.Empty;
            string starringNames = BuildActorCredit(actors);
            int[] chosenScale = ScaleOptions[Math.Abs(genreIndex) % ScaleOptions.Length];
            List<int> scaleIntervals = new List<int>();
            foreach (int interval in chosenScale)
            {
                scaleIntervals.Add(interval);
            }
            int tempoBase = TempoBases[Math.Abs(genreIndex) % TempoBases.Length];
            int tempoBeatsPerMinute = tempoBase + randomGenerator.Next(-8, 9);
            double baseFrequency = RootFrequencies[randomGenerator.Next(0, RootFrequencies.Length)];
            string typographyStyle = TypographyStyles[randomGenerator.Next(0, TypographyStyles.Length)];
            return new TrailerBlueprint
            {
                DurationSeconds = durationSeconds,
                BackgroundTopHex = palette[0],
                BackgroundBottomHex = palette[1],
                HorizonHex = palette[2],
                SilhouetteHex = palette[3],
                AccentHex = palette[4],
                TextHex = palette[5],
                Scenes = scenes,
                TypographyStyle = typographyStyle,
                LeadInText = leadIn,
                StarringText = $"{definition.StarringLabel} {starringNames}".Trim(),
                DirectedByText = $"{definition.DirectedByLabel} {director}".Trim(),
                TitleText = title,
                SubtitleText = $"{genre} / {year}",
                TempoBeatsPerMinute = tempoBeatsPerMinute,
                BaseFrequencyHertz = baseFrequency,
                ScaleIntervals = scaleIntervals,
                PercussionSeed = randomGenerator.Next(1, 100000)
            };
        }

        private static List<string> SelectDistinctScenes(Random randomGenerator, int sceneCount)
        {
            List<string> pool = new List<string>();
            foreach (string sceneType in SceneTypes)
            {
                pool.Add(sceneType);
            }
            for (int index = pool.Count - 1; index > 0; index--)
            {
                int swapIndex = randomGenerator.Next(0, index + 1);
                string temporary = pool[index];
                pool[index] = pool[swapIndex];
                pool[swapIndex] = temporary;
            }
            List<string> selected = new List<string>();
            int limit = Math.Min(sceneCount, pool.Count);
            for (int index = 0; index < limit; index++)
            {
                selected.Add(pool[index]);
            }
            return selected;
        }

        private static string BuildActorCredit(List<string> actors)
        {
            if (actors.Count == 0)
            {
                return string.Empty;
            }
            if (actors.Count == 1)
            {
                return actors[0];
            }
            return $"{actors[0]}, {actors[1]}";
        }
    }
}
