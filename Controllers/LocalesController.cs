using Microsoft.AspNetCore.Mvc;
using MovieStoreShowcase.Models;
using MovieStoreShowcase.Services;

namespace MovieStoreShowcase.Controllers
{
    [ApiController]
    [Route("api/locales")]
    public class LocalesController : ControllerBase
    {
        private readonly LocaleCatalogProvider localeCatalogProvider;

        public LocalesController(LocaleCatalogProvider localeCatalogProvider)
        {
            this.localeCatalogProvider = localeCatalogProvider;
        }

        [HttpGet]
        public ActionResult<List<LocaleSummary>> GetLocales()
        {
            return Ok(localeCatalogProvider.GetSummaries());
        }
    }
}
