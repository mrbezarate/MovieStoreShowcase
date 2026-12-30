namespace MovieStoreShowcase.Models
{
    public class MovieReviewResponse
    {
        public string Author { get; set; } = string.Empty;

        public int Rating { get; set; }

        public string Text { get; set; } = string.Empty;
    }
}
