using MovieStoreShowcase.Services;

namespace MovieStoreShowcase
{
    public class Program
    {
        public static void Main(string[] arguments)
        {
            WebApplicationBuilder builder = WebApplication.CreateBuilder(arguments);
            string? port = Environment.GetEnvironmentVariable("PORT");
            if (!string.IsNullOrWhiteSpace(port))
            {
                builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
            }
            builder.Services.AddControllers();
            builder.Services.AddSingleton<LocaleCatalogProvider>();
            builder.Services.AddSingleton<SeedMixer>();
            builder.Services.AddSingleton<TrailerBlueprintGenerator>();
            builder.Services.AddSingleton<MovieCatalogGenerator>();
            WebApplication application = builder.Build();
            application.Use(async (httpContext, nextDelegate) =>
            {
                httpContext.Response.Headers.Append(
                    "Content-Security-Policy",
                    "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; form-action 'none'; base-uri 'self'");
                await nextDelegate();
            });
            application.UseDefaultFiles();
            application.UseStaticFiles();
            application.MapControllers();
            application.Run();
        }
    }
}
