using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace MovieStoreShowcase.Services
{
    public class SeedMixer
    {
        public int MixSeed(long userSeed, int pageNumber, int itemIndex, int streamTag)
        {
            long combined = 17L;
            combined = unchecked(combined * 31L + userSeed);
            combined = unchecked(combined * 31L + pageNumber);
            combined = unchecked(combined * 31L + itemIndex);
            combined = unchecked(combined * 31L + streamTag);
            combined = unchecked(combined * 1000003L + (combined >> 17));
            combined = unchecked(combined * 1000003L + (combined >> 23));
            int folded = unchecked((int)(combined ^ (combined >> 32)));
            return folded & 0x7FFFFFFF;
        }

        public long ParseUserSeed(string? seedText)
        {
            string normalizedSeed = string.IsNullOrWhiteSpace(seedText) ? "42" : seedText.Trim();
            if (long.TryParse(normalizedSeed, NumberStyles.Integer, CultureInfo.InvariantCulture, out long parsedSeed))
            {
                return parsedSeed;
            }
            byte[] inputBytes = Encoding.UTF8.GetBytes(normalizedSeed);
            byte[] hashBytes = SHA256.HashData(inputBytes);
            return BitConverter.ToInt64(hashBytes, 0);
        }

        public int ComputeSeedFromText(string seedKey)
        {
            byte[] inputBytes = Encoding.UTF8.GetBytes(seedKey);
            byte[] hashBytes = SHA256.HashData(inputBytes);
            return BitConverter.ToInt32(hashBytes, 0) & 0x7FFFFFFF;
        }

        public int CalculateProbabilisticCount(double averageCount, Random randomGenerator)
        {
            double clampedAverage = Math.Clamp(averageCount, 0.0, 10.0);
            int wholePart = (int)Math.Floor(clampedAverage);
            double fractionalPart = clampedAverage - wholePart;
            if (randomGenerator.NextDouble() < fractionalPart)
            {
                return wholePart + 1;
            }
            return wholePart;
        }
    }
}
