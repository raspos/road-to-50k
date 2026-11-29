"""Monthly automated update entrypoint: fetches official World Bank WDI & IMF WEO data and rebuilds static JSON."""
from pipeline.fetch_data import main as fetch_main
from pipeline.process_data import main as process_main


def main():
    fetch_main()
    process_main()


if __name__ == "__main__":
    main()
