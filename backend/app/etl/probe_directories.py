"""
Probe IESO public report directories to find available files.
The IESO may have different file naming patterns than expected.
"""

import requests
from bs4 import BeautifulSoup
from datetime import datetime

directories_to_probe = [
    "RealtimeEnergyLMP",
    "RT_LMP",
    "RealtimeConstTotals",
    "RealtimeTotals",
    "PredispatchLMP",
    "IntertieScheduleFlow",
    "RealtimeIntertieFlow",
    "DAMPrices",
    "DispUnconsHOEP",
    "RealtimeMktPrice",
    "PriceHOEP",
    "PriceHOEPPredispatch",
    "RTMPSummary",
    "DAMMCPSummary",
]

base_url = "http://reports-public.ieso.ca/public/"

print("=" * 80)
print("IESO Public Reports Directory Probe")
print(f"Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
print("=" * 80)

for dir_name in directories_to_probe:
    url = f"{base_url}{dir_name}/"
    try:
        response = requests.get(url, timeout=10)
        if response.status_code == 200:
            soup = BeautifulSoup(response.text, 'html.parser')

            # Look for links to files
            links = soup.find_all('a')
            file_links = [a.get('href') for a in links if a.get('href') and ('PUB_' in a.get('href') or '.xml' in a.get('href') or '.csv' in a.get('href'))]

            if file_links:
                print(f"\n✅ {dir_name}/ - Found {len(file_links)} files")
                # Show last 5 files (most recent)
                for f in file_links[-5:]:
                    print(f"   {f}")
            else:
                # Check if it's an error page
                if "IESO Reports Site" in response.text and "Directory does not exist" in response.text:
                    print(f"❌ {dir_name}/ - Directory does not exist")
                elif "IESO Reports Site" in response.text:
                    print(f"⚠️  {dir_name}/ - Landing page (no file listing)")
                else:
                    print(f"⚠️  {dir_name}/ - No PUB_ files found")
        else:
            print(f"❌ {dir_name}/ - HTTP {response.status_code}")
    except Exception as e:
        print(f"❌ {dir_name}/ - Error: {str(e)[:50]}")

# Also try the main reports page to see all available directories
print("\n" + "=" * 80)
print("Checking main reports index...")
print("=" * 80)

try:
    response = requests.get(base_url, timeout=10)
    soup = BeautifulSoup(response.text, 'html.parser')
    links = soup.find_all('a')

    # Filter for directory-like links
    dirs = [a.get('href') for a in links if a.get('href') and a.get('href').endswith('/') and not a.get('href').startswith('?')]
    if dirs:
        print("Available report directories:")
        for d in sorted(set(dirs))[:30]:
            if d and d != "/" and d != "../":
                print(f"   {d}")
except Exception as e:
    print(f"Error: {e}")
