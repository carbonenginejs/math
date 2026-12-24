# Third-Party Notices

## The C++ standard library's random engines

`src/random.js` implements `std::mt19937` from the algorithm the C++ standard specifies (Matsumoto and
Nishimura's Mersenne Twister, with the standard's parameters and seeding), and `std::random_device` from the host's
cryptographic random source. It copies no library's source.
