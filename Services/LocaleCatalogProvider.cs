using System.Text.Json;
using MovieStoreShowcase.Models;

namespace MovieStoreShowcase.Services
{
    public class LocaleCatalogProvider
    {
        private readonly List<LocaleDefinition> definitions;

        public LocaleCatalogProvider(IHostEnvironment hostEnvironment)
        {
            definitions = LoadDefinitions(hostEnvironment.ContentRootPath);
        }

        public List<LocaleSummary> GetSummaries()
        {
            List<LocaleSummary> summaries = new List<LocaleSummary>();
            foreach (LocaleDefinition definition in definitions)
            {
                summaries.Add(new LocaleSummary
                {
                    Code = definition.Code,
                    DisplayName = definition.DisplayName
                });
            }
            return summaries;
        }

        public LocaleDefinition? FindDefinition(string localeCode)
        {
            foreach (LocaleDefinition definition in definitions)
            {
                if (string.Equals(definition.Code, localeCode, StringComparison.OrdinalIgnoreCase))
                {
                    return definition;
                }
            }
            return definitions.FirstOrDefault();
        }

        private static List<LocaleDefinition> LoadDefinitions(string contentRootPath)
        {
            string directoryPath = Path.Combine(contentRootPath, "Resources", "Locales");
            if (!Directory.Exists(directoryPath))
            {
                return new List<LocaleDefinition>();
            }
            JsonSerializerOptions serializerOptions = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            };
            List<LocaleDefinition> loadedDefinitions = new List<LocaleDefinition>();
            string[] filePaths = Directory.GetFiles(directoryPath, "*.json");
            Array.Sort(filePaths, StringComparer.OrdinalIgnoreCase);
            foreach (string filePath in filePaths)
            {
                string jsonContent = File.ReadAllText(filePath);
                LocaleDefinition? definition = JsonSerializer.Deserialize<LocaleDefinition>(jsonContent, serializerOptions);
                if (definition != null && !string.IsNullOrWhiteSpace(definition.Code))
                {
                    loadedDefinitions.Add(definition);
                }
            }
            return loadedDefinitions;
        }
    }
}
