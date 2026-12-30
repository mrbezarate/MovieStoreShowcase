namespace MovieStoreShowcase.Models
{
    public class MoviePageResponse
    {
        public string Locale { get; set; } = string.Empty;

        public string Seed { get; set; } = string.Empty;

        public int Page { get; set; }

        public int PageSize { get; set; }

        public List<MovieItemResponse> Items { get; set; } = new List<MovieItemResponse>();
    }
}
