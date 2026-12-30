namespace MovieStoreShowcase.Models
{
    public class TrailerScene
    {
        public string SceneType { get; set; } = string.Empty;

        public double CameraStartZoom { get; set; }

        public double CameraEndZoom { get; set; }

        public double CameraPanX { get; set; }

        public double CameraPanY { get; set; }

        public double WeatherIntensity { get; set; }

        public string TransitionStyle { get; set; } = string.Empty;

        public int SeedOffset { get; set; }
    }
}
