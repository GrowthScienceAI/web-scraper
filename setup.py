"""
Setup script for the web-scraper package.
"""

from setuptools import setup, find_packages

def read_requirements(file):
    with open(file) as f:
        return f.read().splitlines()

setup(
    name='web-scraper',
    version='1.1.0',
    packages=find_packages(where='src'),
    package_dir={'': 'src'},
    install_requires=read_requirements('requirements.txt'),
    extras_require={
        'dev': read_requirements('requirements-dev.txt'),
        'test': ['pytest']
    },
    entry_points={
        'console_scripts': [
            'webscraper = webscraper.cli:run',
        ],
    },
    python_requires='>=3.8',
    description='A simple and effective web scraping tool.',
    long_description=open('README.md').read(),
    long_description_content_type='text/markdown',
    url='https://github.com/your-org/web-scraper',
    classifiers=[
        'Programming Language :: Python :: 3',
        'License :: OSI Approved :: MIT License',
        'Operating System :: OS Independent',
    ],
)
