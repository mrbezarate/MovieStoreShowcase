namespace MovieStoreShowcase.Models
{
    public class LocaleDefinition
    {
        public string Code { get; set; } = string.Empty;

        public string DisplayName { get; set; } = string.Empty;

        public string FakerLocale { get; set; } = string.Empty;

        public List<string> Genres { get; set; } = new List<string>();

        public List<string> TitleAdjectives { get; set; } = new List<string>();

        public List<string> TitleNouns { get; set; } = new List<string>();

        public List<string> TitlePatterns { get; set; } = new List<string>();

        public List<string> Places { get; set; } = new List<string>();

        public List<string> IntertitleLeadIns { get; set; } = new List<string>();

        public string StarringLabel { get; set; } = string.Empty;

        public string DirectedByLabel { get; set; } = string.Empty;

        public string ReviewHeaderLabel { get; set; } = string.Empty;

        public List<string> TaglineTemplates { get; set; } = new List<string>();

        public List<string> ReviewTemplates { get; set; } = new List<string>();
    }
}
