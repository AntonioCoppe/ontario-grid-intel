"""
Probe script to find the new IESO Market Renewal Program (MRP) price reports.

After April 30, 2025, HOEP was replaced with Locational Marginal Pricing (LMP).
This script probes various IESO public report URLs to find the active price data.
"""

import requests
from datetime import datetime, timedelta

# Current date for report naming
date_str = datetime.now().strftime("%Y%m%d")
yesterday_str = (datetime.now() - timedelta(days=1)).strftime("%Y%m%d")

# List of potential report URLs to probe
reports_to_probe = [
    # New MRP LMP Reports
    ("RealtimeEnergyLMP (CSV)", f"http://reports-public.ieso.ca/public/RealtimeEnergyLMP/PUB_RealtimeEnergyLMP_{date_str}.csv"),
    ("RealtimeEnergyLMP (XML)", f"http://reports-public.ieso.ca/public/RealtimeEnergyLMP/PUB_RealtimeEnergyLMP_{date_str}.xml"),
    ("RT_LMP (CSV)", f"http://reports-public.ieso.ca/public/RT_LMP/PUB_RT_LMP_{date_str}.csv"),

    # Zonal/Constrained Totals (may contain OZP)
    ("RealtimeConstTotals (CSV)", f"http://reports-public.ieso.ca/public/RealtimeConstTotals/PUB_RealtimeConstTotals_{date_str}.csv"),
    ("RealtimeConstTotals (XML)", f"http://reports-public.ieso.ca/public/RealtimeConstTotals/PUB_RealtimeConstTotals_{date_str}.xml"),

    # Real-time Totals (already working for load)
    ("RealtimeTotals (XML) - Hour 18", f"http://reports-public.ieso.ca/public/RealtimeTotals/PUB_RealtimeTotals_{date_str}18.xml"),

    # Predispatch prices
    ("PredispatchLMP (CSV)", f"http://reports-public.ieso.ca/public/PredispatchLMP/PUB_PredispatchLMP_{date_str}.csv"),

    # Intertie data
    ("IntertieScheduleFlow (CSV)", f"http://reports-public.ieso.ca/public/IntertieScheduleFlow/PUB_IntertieScheduleFlow_{date_str}.csv"),
    ("IntertieScheduleFlow (XML)", f"http://reports-public.ieso.ca/public/IntertieScheduleFlow/PUB_IntertieScheduleFlow_{date_str}.xml"),
    ("RealtimeIntertieFlow", f"http://reports-public.ieso.ca/public/RealtimeIntertieFlow/PUB_RealtimeIntertieFlow_{date_str}.xml"),

    # Day-Ahead Market Prices
    ("DAMPrices (CSV)", f"http://reports-public.ieso.ca/public/DAMPrices/PUB_DAMPrices_{date_str}.csv"),

    # Market Clearing Prices (older format)
    ("DispUnconsHOEP (legacy)", f"http://reports-public.ieso.ca/public/DispUnconsHOEP/PUB_DispUnconsHOEP_{date_str}.csv"),

    # Try yesterday for any missing today files
    ("RealtimeEnergyLMP Yesterday", f"http://reports-public.ieso.ca/public/RealtimeEnergyLMP/PUB_RealtimeEnergyLMP_{yesterday_str}.csv"),
]

print("=" * 80)
print("IESO Market Renewal Program (MRP) Price Report Probe")
print(f"Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
print("=" * 80)

for name, url in reports_to_probe:
    try:
        response = requests.get(url, timeout=10)
        status = response.status_code

        if status == 200:
            content_type = response.headers.get('Content-Type', 'unknown')
            content_length = len(response.content)
            print(f"\n✅ {name}")
            print(f"   URL: {url}")
            print(f"   Size: {content_length:,} bytes | Type: {content_type}")

            # Show first few lines for CSV/text content
            if 'xml' in content_type.lower() or url.endswith('.xml'):
                lines = response.text.split('\n')[:10]
                print("   First 10 lines:")
                for line in lines:
                    print(f"   {line[:100]}")
            elif 'csv' in content_type.lower() or 'text' in content_type.lower() or url.endswith('.csv'):
                lines = response.text.split('\n')[:5]
                print("   Header & first rows:")
                for line in lines:
                    print(f"   {line[:120]}")
        else:
            print(f"❌ {name}: HTTP {status}")
    except Exception as e:
        print(f"❌ {name}: {str(e)[:50]}")

print("\n" + "=" * 80)
print("Probe complete. Use successful URLs to update scraper_ieso.py")
print("=" * 80)
