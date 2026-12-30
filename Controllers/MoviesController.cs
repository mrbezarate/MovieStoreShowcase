using Microsoft.AspNetCore.Mvc;
using MovieStoreShowcase.Models;
using MovieStoreShowcase.Services;

namespace MovieStoreShowcase.Controllers
{
    [ApiController]
    [Route("api/movies")]
    public class MoviesController : ControllerBase
    {
        private readonly LocaleCatalogProvider localeCatalogProvider;

        private readonly MovieCatalogGenerator movieCatalogGenerator;

        public MoviesController(LocaleCatalogProvider localeCatalogProvider, MovieCatalogGenerator movieCatalogGenerator)
        {
            this.localeCatalogProvider = localeCatalogProvider;
            this.movieCatalogGenerator = movieCatalogGenerator;
        }

        [HttpGet]
        public ActionResult<MoviePageResponse> GetMovies(
            [FromQuery] string locale = "en-US",
            [FromQuery] string seed = "42",
            [FromQuery] double likes = 2.5,
            [FromQuery] double reviews = 1.5,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 12)
        {
            if (double.IsNaN(likes) || double.IsInfinity(likes) || likes < 0.0 || likes > 10.0)
            {
                return BadRequest(new { message = "Likes must be between 0 and 10." });
            }
            if (double.IsNaN(reviews) || double.IsInfinity(reviews) || reviews < 0.0 || reviews > 10.0)
            {
                return BadRequest(new { message = "Reviews must be between 0 and 10." });
            }
            if (page < 1)
            {
                return BadRequest(new { message = "Page must be at least 1." });
            }
            if (pageSize < 10 || pageSize > 24)
            {
                return BadRequest(new { message = "Page size must be between 10 and 24." });
            }
            long lastSequence = (long)(page - 1) * pageSize + pageSize;
            if (lastSequence > int.MaxValue)
            {
                return BadRequest(new { message = "Page number exceeds supported range." });
            }
            LocaleDefinition? definition = localeCatalogProvider.FindDefinition(locale);
            if (definition == null)
            {
                return NotFound(new { message = "No locale definitions are available." });
            }
            string normalizedSeed = string.IsNullOrWhiteSpace(seed) ? "42" : seed.Trim();
            MoviePageResponse response = movieCatalogGenerator.GeneratePage(definition, normalizedSeed, likes, reviews, page, pageSize);
            return Ok(response);
        }
    }
}
