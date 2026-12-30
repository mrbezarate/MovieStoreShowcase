namespace MovieStoreShowcase.Models
{
    public class MovieItemResponse
    {
        public int SequenceIndex { get; set; }

        public string Title { get; set; } = string.Empty;

        public int Year { get; set; }

        public string Genre { get; set; } = string.Empty;

        public string Director { get; set; } = string.Empty;

        public List<string> Actors { get; set; } = new List<string>();

        public int LikeCount { get; set; }

        public List<MovieReviewResponse> Reviews { get; set; } = new List<MovieReviewResponse>();

        public TrailerBlueprint Trailer { get; set; } = new TrailerBlueprint();

        public string ReviewHeaderLabel { get; set; } = string.Empty;
    }
}
