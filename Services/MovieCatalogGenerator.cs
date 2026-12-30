using Bogus;
using MovieStoreShowcase.Models;

namespace MovieStoreShowcase.Services
{
    public class MovieCatalogGenerator
    {
        private readonly SeedMixer seedMixer;

        private readonly TrailerBlueprintGenerator trailerBlueprintGenerator;

        public MovieCatalogGenerator(SeedMixer seedMixer, TrailerBlueprintGenerator trailerBlueprintGenerator)
        {
            this.seedMixer = seedMixer;
            this.trailerBlueprintGenerator = trailerBlueprintGenerator;
        }

        public MoviePageResponse GeneratePage(
            LocaleDefinition definition,
            string seedText,
            double likes,
            double reviews,
            int page,
            int pageSize)
        {
            string normalizedSeed = string.IsNullOrWhiteSpace(seedText) ? "42" : seedText.Trim();
            long seedValue = seedMixer.ParseUserSeed(normalizedSeed);
            int localeHash = seedMixer.ComputeSeedFromText(definition.Code);
            int startSequence = ((page - 1) * pageSize) + 1;
            List<MovieItemResponse> items = new List<MovieItemResponse>();
            for (int offset = 0; offset < pageSize; offset++)
            {
                int sequenceIndex = startSequence + offset;
                MovieItemResponse item = GenerateMovieItem(definition, seedValue, localeHash, sequenceIndex, likes, reviews);
                items.Add(item);
            }
            return new MoviePageResponse
            {
                Locale = definition.Code,
                Seed = normalizedSeed,
                Page = page,
                PageSize = pageSize,
                Items = items
            };
        }

        private MovieItemResponse GenerateMovieItem(
            LocaleDefinition definition,
            long seedValue,
            int localeHash,
            int sequenceIndex,
            double likes,
            double reviews)
        {
            int itemSeed = seedMixer.MixSeed(seedValue, localeHash, sequenceIndex, 1);
            Random itemRandom = new Random(itemSeed);
            Faker itemFaker = new Faker(definition.FakerLocale);
            itemFaker.Random = new Randomizer(itemSeed);
            string title = GenerateTitle(definition, itemRandom);
            int year = itemRandom.Next(1978, 2027);
            int genreIndex = definition.Genres.Count > 0 ? itemRandom.Next(0, definition.Genres.Count) : 0;
            string genre = definition.Genres.Count > 0 ? definition.Genres[genreIndex] : string.Empty;
            string director = itemFaker.Name.FullName();
            int actorCount = itemRandom.Next(3, 5);
            List<string> actors = new List<string>();
            for (int actorIndex = 0; actorIndex < actorCount; actorIndex++)
            {
                actors.Add(itemFaker.Name.FullName());
            }
            TrailerBlueprint trailer = trailerBlueprintGenerator.GenerateBlueprint(
                itemRandom,
                definition,
                genreIndex,
                title,
                year,
                genre,
                actors,
                director);
            int likesSeed = seedMixer.MixSeed(seedValue, localeHash, sequenceIndex, 2);
            Random likesRandom = new Random(likesSeed);
            int likeCount = seedMixer.CalculateProbabilisticCount(likes, likesRandom);
            int reviewCountSeed = seedMixer.MixSeed(seedValue, localeHash, sequenceIndex, 4);
            Random reviewCountRandom = new Random(reviewCountSeed);
            int reviewCount = seedMixer.CalculateProbabilisticCount(reviews, reviewCountRandom);
            List<MovieReviewResponse> itemReviews = GenerateReviews(
                definition,
                seedValue,
                localeHash,
                sequenceIndex,
                reviewCount,
                title,
                year,
                genre,
                director,
                actors);
            return new MovieItemResponse
            {
                SequenceIndex = sequenceIndex,
                Title = title,
                Year = year,
                Genre = genre,
                Director = director,
                Actors = actors,
                LikeCount = likeCount,
                Reviews = itemReviews,
                Trailer = trailer,
                ReviewHeaderLabel = definition.ReviewHeaderLabel
            };
        }

        private List<MovieReviewResponse> GenerateReviews(
            LocaleDefinition definition,
            long seedValue,
            int localeHash,
            int sequenceIndex,
            int reviewCount,
            string title,
            int year,
            string genre,
            string director,
            List<string> actors)
        {
            List<MovieReviewResponse> reviews = new List<MovieReviewResponse>();
            for (int reviewIndex = 0; reviewIndex < reviewCount; reviewIndex++)
            {
                int reviewSeed = seedMixer.MixSeed(seedValue, localeHash, sequenceIndex, 100 + reviewIndex);
                Random reviewRandom = new Random(reviewSeed);
                Faker reviewFaker = new Faker(definition.FakerLocale);
                reviewFaker.Random = new Randomizer(reviewSeed);
                string author = reviewFaker.Name.FullName();
                int rating = reviewRandom.Next(1, 6);
                string template = definition.ReviewTemplates.Count > 0
                    ? definition.ReviewTemplates[reviewRandom.Next(0, definition.ReviewTemplates.Count)]
                    : "{title}";
                string actor = actors.Count > 0
                    ? actors[reviewRandom.Next(0, actors.Count)]
                    : director;
                string reviewText = template
                    .Replace("{title}", title, StringComparison.Ordinal)
                    .Replace("{actor}", actor, StringComparison.Ordinal)
                    .Replace("{director}", director, StringComparison.Ordinal)
                    .Replace("{genre}", genre, StringComparison.Ordinal)
                    .Replace("{year}", year.ToString(), StringComparison.Ordinal);
                reviews.Add(new MovieReviewResponse
                {
                    Author = author,
                    Rating = rating,
                    Text = reviewText
                });
            }
            return reviews;
        }

        private static string GenerateTitle(LocaleDefinition definition, Random itemRandom)
        {
            string adjective = definition.TitleAdjectives.Count > 0
                ? definition.TitleAdjectives[itemRandom.Next(0, definition.TitleAdjectives.Count)]
                : string.Empty;
            int nounIndex = definition.TitleNouns.Count > 0
                ? itemRandom.Next(0, definition.TitleNouns.Count)
                : 0;
            string noun = definition.TitleNouns.Count > 0
                ? definition.TitleNouns[nounIndex]
                : string.Empty;
            string secondNoun = noun;
            if (definition.TitleNouns.Count > 1)
            {
                int secondNounIndex = itemRandom.Next(0, definition.TitleNouns.Count - 1);
                if (secondNounIndex >= nounIndex)
                {
                    secondNounIndex++;
                }
                secondNoun = definition.TitleNouns[secondNounIndex];
            }
            string place = definition.Places.Count > 0
                ? definition.Places[itemRandom.Next(0, definition.Places.Count)]
                : noun;
            int number = itemRandom.Next(2, 10);
            string pattern = definition.TitlePatterns.Count > 0
                ? definition.TitlePatterns[itemRandom.Next(0, definition.TitlePatterns.Count)]
                : "{adjective} {noun}";
            return pattern
                .Replace("{adjective}", adjective, StringComparison.Ordinal)
                .Replace("{noun}", noun, StringComparison.Ordinal)
                .Replace("{secondNoun}", secondNoun, StringComparison.Ordinal)
                .Replace("{place}", place, StringComparison.Ordinal)
                .Replace("{number}", number.ToString(), StringComparison.Ordinal)
                .Trim();
        }
    }
}
