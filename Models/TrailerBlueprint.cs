namespace MovieStoreShowcase.Models
{
    public class TrailerBlueprint
    {
        public int DurationSeconds { get; set; }

        public string BackgroundTopHex { get; set; } = string.Empty;

        public string BackgroundBottomHex { get; set; } = string.Empty;

        public string HorizonHex { get; set; } = string.Empty;

        public string SilhouetteHex { get; set; } = string.Empty;

        public string AccentHex { get; set; } = string.Empty;

        public string TextHex { get; set; } = string.Empty;

        public List<TrailerScene> Scenes { get; set; } = new List<TrailerScene>();

        public string TypographyStyle { get; set; } = string.Empty;

        public string LeadInText { get; set; } = string.Empty;

        public string StarringText { get; set; } = string.Empty;

        public string DirectedByText { get; set; } = string.Empty;

        public string TitleText { get; set; } = string.Empty;

        public string SubtitleText { get; set; } = string.Empty;

        public int TempoBeatsPerMinute { get; set; }

        public double BaseFrequencyHertz { get; set; }

        public List<int> ScaleIntervals { get; set; } = new List<int>();

        public int PercussionSeed { get; set; }
    }
}
