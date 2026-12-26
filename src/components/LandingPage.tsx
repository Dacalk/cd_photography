'use client'

import { useState, useEffect, useRef, useMemo, type CSSProperties, type FormEvent } from 'react'
import Link from 'next/link'
import { useTheme } from '@/app/components/ThemeProvider'
import BrandLogo from '@/app/components/BrandLogo'
import {
  formatPackagePrice,
  type PublicStudioConfig,
} from '@/lib/studio-public'

interface PhotoItem {
  id: string
  src: string
  title: string
  meta: string
  category: 'Graduation' | 'Events' | 'Birthday Shoots' | 'Portraits' | 'Nature'
  chapter: 'convocation' | 'stage' | 'celebrations' | 'portraits-nature'
  ratio: number
}

interface ReviewItem {
  id: string
  name: string
  category: 'Graduation' | 'Event' | 'Birthday' | 'Portrait'
  venue: string
  rating: number
  text: string
}

interface PackageFormat {
  label: string
  included: string[]
}

interface PackageCard {
  id: 'Graduation' | 'Event' | 'Birthday' | 'Portrait'
  badge: string
  tag: string
  title: string
  cardTitle: string
  cardSubtitle: string
  desc: string
  venues: string
  tierHeading: string
  formatNote: string
  img: string
  formats: PackageFormat[]
}

const TYPEWRITE_WORDS = ['FOREVER.', 'BEAUTIFULLY.', 'IN LIGHT.', 'WITH HEART.', 'TIMELESSLY.']

const TRUST_ITEMS = [
  '500+ Sessions Shot',
  'High-Res Color-Graded Galleries',
  'Fast Turnaround',
  'Islandwide Coverage',
]

const PHOTO_CATEGORIES = ['All', 'Graduation', 'Events', 'Birthday Shoots', 'Portraits', 'Nature'] as const
type PhotoCategory = (typeof PHOTO_CATEGORIES)[number]

const REVIEW_FILTERS = ['All', 'Graduation', 'Event', 'Birthday', 'Portrait'] as const
type ReviewFilter = (typeof REVIEW_FILTERS)[number]

const VENUE_CHIPS = [
  { label: 'BMICH', value: 'BMICH, Colombo' },
  { label: 'NSBM', value: 'NSBM Green University' },
  { label: 'Galle Face', value: 'Galle Face, Colombo' },
  { label: 'Kandy', value: 'Kandy / Peradeniya' },
  { label: 'Ella', value: 'Ella Highlands' },
]

const DEFAULT_PHOTOS: PhotoItem[] = [
  {
    id: 'p-0',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrCpqieQ3H7zdSEy7UCkCpMHKnUo_u_cx32dE4lRZ3DkihLggBhoV-P87s8ukkli8CLMzFnzeP3WuKNp97GwjdQq3tZbLqwAEKFvNkfaPMZ5wTCkMXIQMoZM9vSx_BrpA-SMQ4sqOtLKkTscTqaULdlC6zqq4ERtF9DacJhH_Ow9iu1T1_O0oa0uSafhcu6_159A50xVAvAF-2yccUmNe0BBN4fBf-1Oya6IgjalazYzfzIuh5KNKD-2MEHfEsfm9tLf',
    title: 'BMICH Convocation Cap Toss',
    meta: 'BMICH · 35mm f/1.4',
    category: 'Graduation',
    chapter: 'convocation',
    ratio: 1.45,
  },
  {
    id: 'p-1',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrCT6BIrdwefsBKwfsZrvNeDEzSqvmEw6_ZEZG6IHyAjdcXlSkgG-VG4qX8o1HVuEOw3ovZnotKxVG3WiAM4hFjpYoawkYyVfaT0qfa_RFuOru0R_yRfHBVvRFpDMeDHoUWxAxHnOpVw1ErRWXJzbU6CgUPol-fRivhAT6RR4dRsFgp7io3JXiizoIQzOSPZMefLcFXTHjR_7Wxju1gkygzS43JWw7twZRq0_QmFVki7opePEzWcdoxO',
    title: 'Golden Rim Editorial',
    meta: 'Colombo Studio · 85mm f/1.4',
    category: 'Portraits',
    chapter: 'portraits-nature',
    ratio: 0.68,
  },
  {
    id: 'p-2',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrAWv4j8zGO8xo5SmgbxzH0_1U47BwL1B1hBPC1Fq6eN7WGmmy4Z9WB7saXbJnVSBHcW08DyZLBhyjm0Pptjf8taM1Pmr7046c273L-ah4uDVCzottoxO4nTiFEhhuSBLVSKhkr6sfJ_hFwZqqs1-Vm3pCku51C5gqe0vG0c9q5pl6dTK2SfbNmMqki1bR9MVEporPG87vjDL6ZCEmL6REZLdR5N_c_g0wGDUloMN688GRIy73lgTV5cAkv5f9w',
    title: 'University Gala & Live Stage',
    meta: 'Nelum Pokuna · 24-70mm',
    category: 'Events',
    chapter: 'stage',
    ratio: 1.05,
  },
  {
    id: 'p-3',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrArHd0qxKxV2e_AS_BEiJpOe_eOO93YWAV5mK246VeX-CbNEp_ExQCQ-mX2Kjdwi5P5pd1UkD7p4gnSIv4g4QRZB6-eeKvgP2LHwzbl7DQOF7BnYS2wXANvVm8Nty3zmz0o59vPHEnNHCffUth81QOCQYvn4uIdRkYqtpJj16uapjkXsaHUcK0B4ISRuXic82gLU4pSndkC3Q-8QVZidHpnjA07259i-pVzdLxsP2JB1A',
    title: 'Convocation Honors Duo',
    meta: 'NSBM · 50mm f/1.2',
    category: 'Graduation',
    chapter: 'convocation',
    ratio: 0.72,
  },
  {
    id: 'p-4',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrAZsIf40yXHQN4if802tpWJ8z7swCszO5EOChr8bH1pNk1iokkrW2Xd5Q4rlPMbmBAFnqV35u7e0MY0y-iV5rETZonpk3Hfnlk475TCGY0VtC3K70z9EfIaZUbXRJp-el9esaOqx-ZDm05pZshXxKpqPQM_Y3wRmmZXt5HOrJPrR_M4kcEUZQXLW_nyqnbus_1O3Lf7Ln49bLDp63sBppArATJRW3m1FNKz8YyUFEVGcl0H8bbJHnd5-GB9Wiuw',
    title: '21st Milestone Toast',
    meta: 'Galle Face · 35mm f/1.4',
    category: 'Birthday Shoots',
    chapter: 'celebrations',
    ratio: 1.08,
  },
  {
    id: 'p-5',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrBOs4mPqUQ1muMMs8lUCb6tz2Rtni5wOfHipM3-HeVH_IU6txYo79VU5B4RVlBl3BtFae-WgY_iWo4Baft_yBrETSQ3CXnzHoJxoS1su3hvlwb97oaM5yCZYW6YLBDeivZUpIuBQVF5R5TaEPor3lYEgFxwMnYa_nhXrNGblFODl8if8keRKnbRK579ijBGTmIAuLU-3d7H6SVmo6op3hV77uyQ5Camc94wblpOhy93-7mbeRStGOcJMw',
    title: 'NSBM Golden-Hour Portraits',
    meta: 'Homagama · 85mm f/1.8',
    category: 'Graduation',
    chapter: 'convocation',
    ratio: 0.68,
  },
  {
    id: 'p-6',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrBzycOf-HsGkXVaK-XZk3ZbRR7s4ClrKd70AYzvThqyO42HP4wKJ4uQvnnVQ6u3LGdw6_o1drE0c94MAxJ2wSk8P79JVBmDe6OjhGew5FBtlOkFMnopa-I8C4RY3ZEnDuEOIinq27-wr1F8i8zfK1q-4yV0ZAFwGDjoK2KxZdJEGn0BsXVeQ3Oy5E6R7QFgMMTDyRQbcEro-ThtdJMqxOoZCZBGI3DHryCuVMBDlI_V',
    title: 'Natural Light Portrait',
    meta: 'Viharamahadevi · 85mm',
    category: 'Portraits',
    chapter: 'portraits-nature',
    ratio: 0.72,
  },
  {
    id: 'p-7',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrCtmHSe_N7bdmfTOnR-3vddzZ-f-uFXnuCFKGpZ92IrQ8as-tWCpftbaJHwroGtXgYhox53NVpD4Ds56p_bKT8jlKMHVRDojmo6UbJyaFxqGdFyvrP1tZ7dcqWDVxkvbXmzTxKD2rz2n-XSXwBiMpNYF-rQL1Sy25raHtoPBdekzxYEPtSliftK3Mj1XLX7S8Vc4LsGgX2NdAlXY9wlg3o850cXm0JSeQXfuX7jVy4riDKkMMQn_BhYQZwI',
    title: 'Ella Highlands First Light',
    meta: 'Ella Highlands · 24mm',
    category: 'Nature',
    chapter: 'portraits-nature',
    ratio: 1.85,
  },
  {
    id: 'p-8',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrDoEKQ2Ufe--5nN-S3LC0NsbXWgpRqITCixk90JBY5cvWoenrBBTraJAjO4RvE9xVsoX8t_noooMeoxTMB0yCMEWFP3cF_RGrjNepuZyIrAincx1x1TrnazY04V-whP4KeLwU51p5TjIjy49UTuBP1O9Zqc_l9-vptt0N0q5o2B6ylVNEWEP40y70WXhDl7msuUCfErMBdTgheg1o8bzK64E2JWt7OrN57YuKAUfQ5HE8kzAHNDQdqwj67Z6Q',
    title: 'Galle Fort Blue Hour',
    meta: 'Galle Fort · 24mm f/2.8',
    category: 'Nature',
    chapter: 'portraits-nature',
    ratio: 1.4,
  },
  {
    id: 'p-9',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrA5wqMdBGPnIaxWojeLjuoklNGD3FOGiosoPh9IfqxmaHnwIZ0JNIZyH3duNu_Def_LVsdwKw7ELAFnaipSEmNi8QLfsEilXvCzz0bGxZR5vcrQoCHMgX3CYPTf1Dy7vxMKBsU0onjPGyjVKfoxn_H6pEZPnxXDTbiPBXP6S13LLFru18uRH1B2RdMT8iNuuemr9BCF8_PgIpT6zf4Ic3JmDIcgW4U9eQdVK4RFX9f79w',
    title: 'Stage Spotlight Moment',
    meta: 'BMICH · 70-200mm',
    category: 'Events',
    chapter: 'stage',
    ratio: 0.62,
  },
  {
    id: 'p-10',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrAzt3DiXGv2yZn1dfpIPs57id040VTY-jKX9eFmJRumeIhpX1FYKaS2vS1BRbUbU3-7WdgQFNfRsCmN4xIoVW1URO7YCkjYswRmDq5OtZwPDKCXt1p0BYPiU-bCdM1nJ8OTGuyFN9kWqMWGxa_A52_Aph-YwmWyQ5Y0Vmh7aWCreFg3T-Wr32uVkzzhmPwKe2uFTAIajEMWxm5NMBDqrcLI47IjsySQs-plAliAFFWnRBRbyByS7wgQ',
    title: 'Candlelight & Wishes',
    meta: 'Cinnamon Grand · 35mm',
    category: 'Birthday Shoots',
    chapter: 'celebrations',
    ratio: 0.64,
  },
  {
    id: 'p-11',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrDEo19mGc9Ncs1B_6nU8gkJDRkSVHUhRZlExDTXUaQhklddNrWikqOInnaJFFiD1v0nZJPvPYX603OIL0yyCY-FThlBK_IPdZhDZz9oRKt6Vxda-TRYoRx_7UI9X1ocimjuWJyAG__o1fU38cmHSu5IuD2v4_uzXlg8-9oZo-7oLVeYdfsIUVM1pxh5GvWEPUVdeLFRr6Kd1cX5iITxCdrrO-iWo1x--coYktxp5TVwXQ',
    title: 'Campus Lawn Celebration',
    meta: 'SLIIT · 35mm f/1.4',
    category: 'Graduation',
    chapter: 'convocation',
    ratio: 0.62,
  },
  {
    id: 'p-12',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrAl8iW05KRM0LK4KffEhK4Vpy6xe7biAxUpPi8TSXSLIE7ewo1--n6wwww38mn7hCUYQThgIDfxs35W47xJU4SBvcqf4YVOpJTrZnCgZO2JLlU98py6-R1OJN2S52BGtwu_TWari_AeG-Ek-5kBukXrJPpksukbJ5cp9LZBrF1xN7M5aN_o9QBZ8ggKBJF2bkzc1qkjPIpZQP3Wj5w4-XanhrnqgN7RICBqmZdRCy1wUQ',
    title: 'Faculty Steps Portrait',
    meta: 'Peradeniya · 50mm',
    category: 'Graduation',
    chapter: 'convocation',
    ratio: 0.64,
  },
  {
    id: 'p-13',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrCo4Mc_DHEyirGrz1L9F_crBNKWYNew03uQQbPO-rbeiP4x83j8eTOFI13kmjCRpyDxsA5r26H_Mj9O_ROBRKK6i241mOombyTs9XBmHbXShJDC21svYLZqxZBxR9RGvr5rv76g9wRPBVBzBK84W9Had86CNCxK97thKTRk8g4WVlNVoy1_pZYE0i7Vj6KgjKet3cxaJDW-NlsT6FbtMo2yObRRcQghGpO0ZJHAm-_grA',
    title: 'Golden Hour Silhouette',
    meta: 'Mount Lavinia · 85mm',
    category: 'Portraits',
    chapter: 'portraits-nature',
    ratio: 0.62,
  },
  {
    id: 'p-14',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrBHYf7UMhmg7P8b0BJKIEEneFrpfKUTZDdzhLfKybKEZ_WGPxqgv2pZpcQkPsFhOkS6VGeGKAULFSZHQoaxV9Vtn0dCqoyx4xslm49Is2MSuhk0asO6UAcGBYE5MyotgX9s-zfMPfzZzhfcFdugmQucUwu0z4UmVBjVyefEMhex8qdjzIhFBoWvp6PoB35RaQRnzwJSNPr9V7B7QsgDZxeSSL9Mt2n3y1tT1q_bssNg0g',
    title: 'Evening Garden Gathering',
    meta: 'Colombo 07 · 35mm',
    category: 'Birthday Shoots',
    chapter: 'celebrations',
    ratio: 0.72,
  },
  {
    id: 'p-15',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrD3sGKpONIIelmjQpIzVvIRNTDILOfx7L2rVbbuUubTwYuMlyXjbdvwAxcDXhYMgAyxWmXmDlJGhyCRQSKaxvqbkWy6C5KAGxtGZC23sgL3_c2GFzfbilPSBFCzj5BwX_nS9NiwYz8BXG5i0qS7YkRF0nwOC1_4fxSftaCgYTwJV_LV_zHrvjf7lK81VqH6OY65jdOfp75osdHnWuNdcHww_8qxLss_JcjOOW9uxVmEk6KWC2E',
    title: 'Annual Awards Gala',
    meta: 'Shangri-La · 24-70mm',
    category: 'Events',
    chapter: 'stage',
    ratio: 1.15,
  },
  {
    id: 'p-16',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrBHFJdzEQmWXrAvBYlpz0M5Ny16avSRSmwZxBIDA8_IdTz-zkeUiiKX9vOLdFmwaPykYQtOt6c6g22m0GqglOVVdNUc9q9m8FDFSdAJ6VgvmFPYwBG7TC7NcKwCaNYDOQ2Zj9GJKiMnjI0v3s7i967ops3XqKDcRGJw9Y-pkgCelXwWjjlf_jbQk2y490kPhWkz-Tw9icydnXNm4PiPCyWKYXq6UuKyllkS_2WxvLFn1Q',
    title: 'Editorial Studio Frame',
    meta: 'Colombo · 50mm f/1.4',
    category: 'Portraits',
    chapter: 'portraits-nature',
    ratio: 0.68,
  },
  {
    id: 'p-17',
    src: 'https://lh3.googleusercontent.com/aida/ALJJyrAnjbl2P4g3i2nPvN4GdCqwrJUpqhYsYGYs6IQqBvuE_sRBJegQ5DTF9AkLrXWQ7ehivwguUZsAqPRJ1ybX-FJu-Sy8EP8nBaIZSPqaE3LHTKaMozfLhhHOKHfw3tnfxaFCiO-HOVbDNl1yaXJSrtFrl0iDd96tcC_6mAyzXIai9VwNCpvHN06q0qyqa7EjzNPH37O19NGltEaPQi4FvuJaFfmDk3WsFJ8u-lUr8gKwVw',
    title: 'Highland Ridge Morning',
    meta: 'Nuwara Eliya · 35mm',
    category: 'Nature',
    chapter: 'portraits-nature',
    ratio: 0.68,
  },
]

const CHAPTER_DATA: Record<string, { lines: [string, string, string, string]; subline: string }> = {
  all: {
    lines: ['FRAMES', 'FROM', 'REAL', 'MOMENTS.'],
    subline: 'Scroll to shift the gallery.',
  },
  convocation: {
    lines: ['CAPS', 'IN THE', 'GOLDEN', 'HOUR.'],
    subline: 'NSBM, BMICH & campuses islandwide.',
  },
  stage: {
    lines: ['LIVE', 'LIGHT', 'LOUD', 'ENERGY.'],
    subline: 'Concerts, stages & corporate nights.',
  },
  celebrations: {
    lines: ['CANDLE', 'LIGHT &', 'REAL', 'LAUGHTER.'],
    subline: 'Private tables & celebration flashes.',
  },
  'portraits-nature': {
    lines: ['QUIET', 'FRAMES', 'HELD', 'STILL.'],
    subline: 'Hill country mist, coast & portraits.',
  },
}

const CATEGORY_TO_CHAPTER: Record<PhotoCategory, string> = {
  All: 'all',
  Graduation: 'convocation',
  Events: 'stage',
  'Birthday Shoots': 'celebrations',
  Portraits: 'portraits-nature',
  Nature: 'portraits-nature',
}

const DEFAULT_REVIEWS: ReviewItem[] = [
  {
    id: 'r-1',
    name: 'Dulan Nithila Liyanarachchi',
    category: 'Graduation',
    venue: 'BMICH Convocation',
    rating: 5,
    text: 'A big thank you for capturing the beautiful moments of my convocation day. Absolutely loved the pictures and the wonderful shots!',
  },
  {
    id: 'r-2',
    name: 'W.G.N. Prabodha',
    category: 'Event',
    venue: 'Nelum Pokuna Gala',
    rating: 5,
    text: 'Absolutely stunning work! Your creativity and attention to every little detail truly make your photography special.',
  },
  {
    id: 'r-3',
    name: 'Ayodya De Silva',
    category: 'Portrait',
    venue: 'Colombo Editorial',
    rating: 5,
    text: 'Thank you so much for your kindness and genuine support. I truly appreciate it and highly recommend your service!',
  },
  {
    id: 'r-4',
    name: 'Kavindi Perera',
    category: 'Birthday',
    venue: 'Galle Face Milestone',
    rating: 5,
    text: 'Every candid toast and candlelight frame felt natural and effortless. We received our full edited gallery faster than expected.',
  },
]

const PACKAGE_CARDS: PackageCard[] = [
  {
    id: 'Graduation',
    badge: '01 • CONVOCATION',
    tag: 'MOST BOOKED',
    title: 'Graduation Shoot',
    cardTitle: 'Graduation Shoot',
    cardSubtitle: 'Individual, Couple & Group',
    desc: "Bookings are now open! Let's capture your graduation memories beautifully.",
    venues: 'NSBM Green University • +94 773 028 797 • Digital Delivery',
    tierHeading: '01. PACKAGE FORMAT',
    formatNote: 'Digital Photo Delivery',
    img: 'https://lh3.googleusercontent.com/aida/ALJJyrBOs4mPqUQ1muMMs8lUCb6tz2Rtni5wOfHipM3-HeVH_IU6txYo79VU5B4RVlBl3BtFae-WgY_iWo4Baft_yBrETSQ3CXnzHoJxoS1su3hvlwb97oaM5yCZYW6YLBDeivZUpIuBQVF5R5TaEPor3lYEgFxwMnYa_nhXrNGblFODl8if8keRKnbRK579ijBGTmIAuLU-3d7H6SVmo6op3hV77uyQ5Camc94wblpOhy93-7mbeRStGOcJMw',
    formats: [
      {
        label: 'Individual',
        included: [
          'Unlimited professionally edited photos',
          '1-hour photoshoot session',
          'Multiple poses & creative shots',
          'Individual portraits & digital delivery',
        ],
      },
      {
        label: 'Couple',
        included: [
          'Unlimited professionally edited photos',
          '1-hour photoshoot session',
          'Individual portraits for both graduates',
          'Couple portraits, creative poses & digital delivery',
        ],
      },
      {
        label: 'Group (3–5)',
        included: [
          'Unlimited individual edited photos/person',
          'Unlimited group photos',
          '1-hour photoshoot session',
          'Digital photo delivery',
        ],
      },
      {
        label: 'Group (6–10)',
        included: [
          'Unlimited individual edited photos/person',
          'Unlimited group photos',
          '2-hour photoshoot session',
          'Digital photo delivery',
        ],
      },
    ],
  },
  {
    id: 'Event',
    badge: '02 • LIVE & GALA',
    tag: 'LIVE COVERAGE',
    title: 'Event',
    cardTitle: 'Event Coverage',
    cardSubtitle: 'Corporate, Concert & Gala',
    desc: 'Corporate functions, live concerts & university galas with crisp low-light storytelling.',
    venues: 'Colombo • Nelum Pokuna • Shangri-La • Islandwide',
    tierHeading: '01. COVERAGE SCOPE',
    formatNote: 'Full Event Coverage • Digital Delivery',
    img: 'https://lh3.googleusercontent.com/aida/ALJJyrAWv4j8zGO8xo5SmgbxzH0_1U47BwL1B1hBPC1Fq6eN7WGmmy4Z9WB7saXbJnVSBHcW08DyZLBhyjm0Pptjf8taM1Pmr7046c273L-ah4uDVCzottoxO4nTiFEhhuSBLVSKhkr6sfJ_hFwZqqs1-Vm3pCku51C5gqe0vG0c9q5pl6dTK2SfbNmMqki1bR9MVEporPG87vjDL6ZCEmL6REZLdR5N_c_g0wGDUloMN688GRIy73lgTV5cAkv5f9w',
    formats: [
      {
        label: 'Corporate Event',
        included: [
          'Keynote & panel coverage',
          'Candid networking & VIP portraits',
          '48-hour highlight previews',
          'Full high-res digital gallery',
        ],
      },
      {
        label: 'Live Concert',
        included: [
          'Stage & artist performance stills',
          'Crowd energy & atmospheric frames',
          'Low-light editorial color grade',
          'Digital press & social delivery',
        ],
      },
      {
        label: 'University Gala',
        included: [
          'Red carpet & arrival portraits',
          'Awards & stage ceremony coverage',
          'Group & committee photographs',
          'Online shareable gallery link',
        ],
      },
    ],
  },
  {
    id: 'Birthday',
    badge: '03 • CELEBRATION',
    tag: 'CANDID STORIES',
    title: 'Birthday',
    cardTitle: 'Birthday Shoots',
    cardSubtitle: 'Intimate & Milestone Parties',
    desc: 'Milestone dinners & candid celebrations crafted with warm editorial lighting and natural direction.',
    venues: 'Colombo • Galle Face • Private Venues • Islandwide',
    tierHeading: '01. CELEBRATION SCALE',
    formatNote: 'Candid + Portraits • Digital Delivery',
    img: 'https://lh3.googleusercontent.com/aida/ALJJyrAzt3DiXGv2yZn1dfpIPs57id040VTY-jKX9eFmJRumeIhpX1FYKaS2vS1BRbUbU3-7WdgQFNfRsCmN4xIoVW1URO7YCkjYswRmDq5OtZwPDKCXt1p0BYPiU-bCdM1nJ8OTGuyFN9kWqMWGxa_A52_Aph-YwmWyQ5Y0Vmh7aWCreFg3T-Wr32uVkzzhmPwKe2uFTAIajEMWxm5NMBDqrcLI47IjsySQs-plAliAFFWnRBRbyByS7wgQ',
    formats: [
      {
        label: 'Intimate Dinner',
        included: [
          '2-hour candid celebration coverage',
          'Family & guest portrait session',
          'Cake-cutting & toast highlights',
          'Color-graded digital gallery',
        ],
      },
      {
        label: 'Milestone Party',
        included: [
          '3-hour full event storytelling',
          'Decor, venue & detail frames',
          'Guided couple & friend portraits',
          'Online high-res photo delivery',
        ],
      },
      {
        label: 'Grand Celebration',
        included: [
          'Extended celebration coverage',
          'Stage, speeches & dance floor',
          'Dedicated family portrait window',
          'Fast-turnaround highlight set',
        ],
      },
    ],
  },
  {
    id: 'Portrait',
    badge: '04 • EDITORIAL',
    tag: 'GOLDEN HOUR',
    title: 'Portrait',
    cardTitle: 'Portrait Sessions',
    cardSubtitle: 'Solo, Couple & Creative Brand',
    desc: 'Editorial studio & outdoor golden-hour portraits tailored for individuals, couples, and creatives.',
    venues: 'Colombo Studio • Galle Face • Outdoor Locations',
    tierHeading: '01. PORTRAIT SESSION TYPE',
    formatNote: 'Guided Direction • Digital Delivery',
    img: 'https://lh3.googleusercontent.com/aida/ALJJyrCT6BIrdwefsBKwfsZrvNeDEzSqvmEw6_ZEZG6IHyAjdcXlSkgG-VG4qX8o1HVuEOw3ovZnotKxVG3WiAM4hFjpYoawkYyVfaT0qfa_RFuOru0R_yRfHBVvRFpDMeDHoUWxAxHnOpVw1ErRWXJzbU6CgUPol-fRivhAT6RR4dRsFgp7io3JXiizoIQzOSPZMefLcFXTHjR_7Wxju1gkygzS43JWw7twZRq0_QmFVki7opePEzWcdoxO',
    formats: [
      {
        label: 'Individual',
        included: [
          '20+ professionally retouched portraits',
          '45-minute guided solo session',
          'Outfit & posing direction',
          'High-res digital delivery',
        ],
      },
      {
        label: 'Couple',
        included: [
          '30+ professionally edited photos',
          '60-minute golden-hour session',
          'Candid & editorial couple frames',
          'Online high-res gallery',
        ],
      },
      {
        label: 'Creative / Brand',
        included: [
          '25+ brand & lookbook portraits',
          '60-minute styled session',
          'Web & social-ready crops',
          'Full digital delivery',
        ],
      },
    ],
  },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return (
    parts
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || 'C'
  )
}

function MdIcon({
  name,
  className = '',
  fill = false,
}: {
  name: string
  className?: string
  fill?: boolean
}) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={fill ? { fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24" } : undefined}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}

export interface LandingReviewInput {
  id: string
  reviewer_name: string
  venue_campus?: string | null
  category: string
  rating: number
  comment: string
  status?: string
}

function mapReviewCategory(value: string): ReviewItem['category'] {
  const upper = value.toUpperCase()
  if (upper === 'EVENT') return 'Event'
  if (upper === 'BIRTHDAY') return 'Birthday'
  if (upper === 'PORTRAIT') return 'Portrait'
  return 'Graduation'
}

export interface LandingPhotoInput {
  id: string
  src: string
  title: string
  caption?: string | null
  category: string
}

function mapPhotoCategory(value: string): PhotoItem['category'] {
  const lower = value.toLowerCase()
  if (lower.includes('grad') || lower.includes('convoc')) return 'Graduation'
  if (lower.includes('birth')) return 'Birthday Shoots'
  if (lower.includes('event') || lower.includes('gala') || lower.includes('concert')) return 'Events'
  if (lower.includes('nature') || lower.includes('land')) return 'Nature'
  return 'Portraits'
}

function mapCategoryToChapter(cat: PhotoItem['category']): PhotoItem['chapter'] {
  if (cat === 'Graduation') return 'convocation'
  if (cat === 'Events') return 'stage'
  if (cat === 'Birthday Shoots') return 'celebrations'
  return 'portraits-nature'
}

export default function LandingPage({
  reviews: initialReviews,
  photos: initialPhotos,
  packageCovers,
  studioConfig,
}: {
  reviews?: LandingReviewInput[]
  photos?: LandingPhotoInput[]
  packageCovers?: Record<string, string>
  studioConfig?: PublicStudioConfig
}) {
  const { theme, toggleTheme } = useTheme()
  const [failedPkgCovers, setFailedPkgCovers] = useState<Record<string, boolean>>({})

  const marqueeEnabled = studioConfig ? studioConfig.marquee_enabled : true
  const marqueeMode = studioConfig?.marquee_mode ?? 'ltr'
  const marqueePhrases =
    studioConfig && studioConfig.marquee_phrases.length > 0
      ? studioConfig.marquee_phrases
      : TRUST_ITEMS
  const activePackages = useMemo(
    () =>
      (studioConfig?.packages ?? [])
        .filter((p) => p.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [studioConfig]
  )

  const galleryPhotos = useMemo<PhotoItem[]>(() => {
    if (initialPhotos && initialPhotos.length > 0) {
      const ratios = [1.45, 0.68, 1.05, 0.72, 1.08, 0.68]
      return initialPhotos.map((p, idx) => {
        const category = mapPhotoCategory(p.category)
        return {
          id: p.id,
          src: p.src,
          title: p.title,
          meta: p.caption || p.category,
          category,
          chapter: mapCategoryToChapter(category),
          ratio: ratios[idx % ratios.length],
        }
      })
    }
    return DEFAULT_PHOTOS
  }, [initialPhotos])

  // Mobile nav drawer
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Hero typewriter
  const [typeText, setTypeText] = useState(TYPEWRITE_WORDS[0])
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let wordIdx = 0
    let charIdx = TYPEWRITE_WORDS[0].length
    let deleting = true
    let timer: ReturnType<typeof setTimeout>

    const tick = () => {
      const current = TYPEWRITE_WORDS[wordIdx]
      if (deleting) {
        charIdx = Math.max(0, charIdx - 1)
        setTypeText(current.slice(0, charIdx))
        if (charIdx === 0) {
          deleting = false
          wordIdx = (wordIdx + 1) % TYPEWRITE_WORDS.length
          timer = setTimeout(tick, 260)
        } else {
          timer = setTimeout(tick, 48)
        }
      } else {
        charIdx = Math.min(current.length, charIdx + 1)
        setTypeText(current.slice(0, charIdx))
        if (charIdx === current.length) {
          deleting = true
          timer = setTimeout(tick, 1800)
        } else {
          timer = setTimeout(tick, 85)
        }
      }
    }

    timer = setTimeout(tick, 1800)
    return () => clearTimeout(timer)
  }, [])

  // Hero 3-slot rotating stack
  const [heroStep, setHeroStep] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)
  useEffect(() => {
    if (heroPaused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => {
      setHeroStep((s) => (s + 1) % galleryPhotos.length)
    }, 4000)
    return () => clearInterval(id)
  }, [heroPaused, galleryPhotos.length])

  const heroSlots = [
    galleryPhotos[(1 + heroStep) % galleryPhotos.length],
    galleryPhotos[(2 + heroStep) % galleryPhotos.length],
    galleryPhotos[(4 + heroStep) % galleryPhotos.length],
  ]

  // Photostream filter + scroll progress + right-rail chapter
  const workRef = useRef<HTMLElement>(null)
  const [activePhotoCategory, setActivePhotoCategory] = useState<PhotoCategory>('All')
  const [scrollPct, setScrollPct] = useState(20)
  const [activeChapterKey, setActiveChapterKey] = useState('all')

  useEffect(() => {
    const order = ['convocation', 'stage', 'celebrations', 'portraits-nature']
    let ticking = false
    const update = () => {
      const el = workRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const total = Math.max(rect.height - vh * 0.35, 1)
      const passed = Math.min(Math.max(vh * 0.45 - rect.top, 0), total)
      const ratio = passed / total
      setScrollPct(Math.min(Math.max(Math.round(20 + ratio * 80), 20), 100))

      if (activePhotoCategory === 'All') {
        if (rect.top < vh * 0.55 && rect.bottom > vh * 0.25 && passed > 0) {
          const idx = Math.min(Math.floor(ratio * order.length), order.length - 1)
          setActiveChapterKey(order[Math.max(idx, 0)])
        } else {
          setActiveChapterKey('all')
        }
      }
    }

    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        update()
        ticking = false
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [activePhotoCategory])

  const displayedChapter =
    activePhotoCategory === 'All'
      ? CHAPTER_DATA[activeChapterKey] ?? CHAPTER_DATA.all
      : CHAPTER_DATA[CATEGORY_TO_CHAPTER[activePhotoCategory]] ?? CHAPTER_DATA.all

  const orderedPhotos = useMemo(() => {
    if (activePhotoCategory === 'All') return galleryPhotos
    const matching = galleryPhotos.filter((p) => p.category === activePhotoCategory)
    const rest = galleryPhotos.filter((p) => p.category !== activePhotoCategory)
    return [...matching, ...rest]
  }, [activePhotoCategory, galleryPhotos])

  // Reviews state
  const reviews = useMemo<ReviewItem[]>(() => {
    if (initialReviews && initialReviews.length > 0) {
      return initialReviews.map((r) => ({
        id: String(r.id),
        name: r.reviewer_name,
        category: mapReviewCategory(r.category),
        venue: r.venue_campus || 'Sri Lanka',
        rating: Number(r.rating || 5),
        text: r.comment,
      }))
    }
    return DEFAULT_REVIEWS
  }, [initialReviews])
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('All')
  const [activeReviewIdx, setActiveReviewIdx] = useState(0)
  const [reviewPaused, setReviewPaused] = useState(false)

  const filteredReviews = useMemo(() => {
    if (reviewFilter === 'All') return reviews
    const matches = reviews.filter((r) => r.category === reviewFilter)
    return matches.length > 0 ? matches : reviews
  }, [reviews, reviewFilter])

  const currentReview = filteredReviews[activeReviewIdx % filteredReviews.length] ?? DEFAULT_REVIEWS[0]

  useEffect(() => {
    if (reviewPaused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => {
      setActiveReviewIdx((i) => (i + 1) % filteredReviews.length)
    }, 6500)
    return () => clearInterval(id)
  }, [reviewPaused, filteredReviews.length])

  // Packages & Configurator modal
  const [selectedPkgId, setSelectedPkgId] = useState<string>('')
  const [pkgFormatIdx, setPkgFormatIdx] = useState(0)
  const [pkgLocation, setPkgLocation] = useState('')
  const [pkgModalOpen, setPkgModalOpen] = useState(false)

  const resolvedPackages = useMemo(() => {
    const dbPackages = studioConfig?.packages ?? []

    if (dbPackages.length === 0) {
      return PACKAGE_CARDS.map((card) => ({
        ...card,
        id: card.id as string,
        helperText:
          "Dial in your format & location right here—we'll tailor the quote to match.",
        locationLabel: '02. SHOOT LOCATION',
        locationRegionTag: 'Anywhere in Sri Lanka · +05:30',
        locationPlaceholder: 'Type any venue, campus, or city in Sri Lanka...',
        quickPickLocations: VENUE_CHIPS,
        quotationLabel: 'Custom Quote',
        quotationSubtext: 'Continue to pre-fill your booking request',
        ctaLabel: 'Request a Shoot',
      }))
    }

    return dbPackages.map((dbPkg, idx) => {
      const slugLower = dbPkg.slug.toLowerCase()
      const catLower = dbPkg.category.toLowerCase()
      const nameLower = dbPkg.name.toLowerCase()

      const fallbackCard = PACKAGE_CARDS.find((card) => {
        const needle = card.id.toLowerCase()
        return (
          slugLower.includes(needle) ||
          catLower.includes(needle) ||
          nameLower.includes(needle)
        )
      })

      const fallbackIncluded = fallbackCard?.formats[0]?.included ?? []
      const includedList =
        dbPkg.features && dbPkg.features.length > 0
          ? dbPkg.features
          : fallbackIncluded

      const formats =
        dbPkg.scope_options && dbPkg.scope_options.length > 0
          ? dbPkg.scope_options.map((label) => ({
              label,
              included: includedList,
            }))
          : fallbackCard
            ? fallbackCard.formats.map((f) => ({
                ...f,
                included:
                  dbPkg.features && dbPkg.features.length > 0
                    ? dbPkg.features
                    : f.included,
              }))
            : [{ label: 'Standard Session', included: includedList }]

      const defaultBadge = `0${idx + 1} · ${dbPkg.category.toUpperCase()}`

      return {
        id: dbPkg.id || dbPkg.slug || `pkg-${idx}`,
        fallbackKey: fallbackCard?.id,
        badge: dbPkg.index_badge || fallbackCard?.badge || defaultBadge,
        tag: dbPkg.corner_badge || fallbackCard?.tag || 'FEATURED',
        title: dbPkg.name || fallbackCard?.title || 'Photography Session',
        cardTitle:
          dbPkg.name || fallbackCard?.cardTitle || 'Photography Session',
        cardSubtitle:
          dbPkg.subtitle ||
          fallbackCard?.cardSubtitle ||
          dbPkg.description ||
          '',
        desc:
          dbPkg.subtitle ||
          dbPkg.description ||
          fallbackCard?.desc ||
          'Custom photography coverage tailored to your occasion.',
        img:
          dbPkg.cover_image_url ||
          fallbackCard?.img ||
          PACKAGE_CARDS[0].img,
        tierHeading:
          dbPkg.modal_section_label ||
          fallbackCard?.tierHeading ||
          '01. PACKAGE FORMAT',
        formatNote:
          dbPkg.modal_delivery_tag ||
          fallbackCard?.formatNote ||
          'Full Coverage • Digital Delivery',
        helperText:
          dbPkg.modal_helper_text ||
          "Dial in your format & location right here—we'll tailor the quote to match.",
        formats,
        locationLabel: dbPkg.location_label || '02. SHOOT LOCATION',
        locationRegionTag:
          dbPkg.location_region_tag || 'Anywhere in Sri Lanka · +05:30',
        locationPlaceholder:
          dbPkg.location_placeholder ||
          'Type any venue, campus, or city in Sri Lanka...',
        quickPickLocations: Array.isArray(dbPkg.quick_pick_locations)
          ? dbPkg.quick_pick_locations.map((l) => ({ label: l, value: l }))
          : [],
        quotationLabel:
          dbPkg.show_price && dbPkg.price_lkr
            ? `LKR ${dbPkg.price_lkr.toLocaleString()}`
            : dbPkg.quotation_label || 'Custom Quote',
        quotationSubtext:
          dbPkg.quotation_subtext || 'Continue to pre-fill your booking request',
        ctaLabel: dbPkg.cta_label || 'Request a Shoot',
      }
    })
  }, [studioConfig?.packages])

  const activePkg =
    resolvedPackages.find((c) => c.id === selectedPkgId) ?? resolvedPackages[0]
  const activeFormat = activePkg.formats[pkgFormatIdx] ?? activePkg.formats[0]

  // Lightbox modal
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const lightboxPhoto = lightboxIdx !== null ? galleryPhotos[lightboxIdx % galleryPhotos.length] : null

  // Escape key handler for all modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPkgModalOpen(false)
        setLightboxIdx(null)
      }
      if (lightboxIdx !== null) {
        if (e.key === 'ArrowLeft') {
          setLightboxIdx((i) => (i === null ? null : (i - 1 + galleryPhotos.length) % galleryPhotos.length))
        } else if (e.key === 'ArrowRight') {
          setLightboxIdx((i) => (i === null ? null : (i + 1) % galleryPhotos.length))
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxIdx, galleryPhotos.length])

  const openBooking = (category?: string, location?: string, format?: string) => {
    const params = new URLSearchParams()
    if (category) params.set('category', category)
    if (format) params.set('format', format)
    if (location) params.set('location', location)
    const qs = params.toString()
    window.location.assign(qs ? `/request-a-shoot?${qs}` : '/request-a-shoot')
  }

  const handlePkgSubmit = (e: FormEvent) => {
    e.preventDefault()
    try {
      sessionStorage.setItem(
        'cd_booking_prefill',
        JSON.stringify({
          session: activePkg.id,
          format: activeFormat?.label ?? '',
          location: pkgLocation.trim(),
          fromPopup: true,
        })
      )
    } catch {
      // ignore storage errors
    }
    setPkgModalOpen(false)
    openBooking(
      activePkg.id,
      pkgLocation.trim(),
      activeFormat?.label ?? ''
    )
  }

  const curRevNum = String((activeReviewIdx % filteredReviews.length) + 1).padStart(2, '0')
  const totRevNum = String(filteredReviews.length).padStart(2, '0')
  const reviewPct = Math.round((((activeReviewIdx % filteredReviews.length) + 1) / filteredReviews.length) * 100)

  return (
    <div className="min-h-screen flex flex-col bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink font-sans antialiased overflow-x-clip">
      {/* 1. Top Scrolling Announcement Ticker (32px) */}
      <div className="h-8 bg-ticker-bg text-ticker-ink overflow-hidden flex items-center border-b border-dark-hairline">
        <div className="marquee-track flex items-center">
          {[0, 1].map((dup) => (
            <span
              key={dup}
              aria-hidden={dup === 1}
              className="font-sans text-[12px] leading-4 tracking-[1.2px] font-semibold uppercase px-4 flex items-center gap-3 whitespace-nowrap"
            >
              Now Booking 2026/2027 Graduation, Event &amp; Portrait Sessions{' '}
              <span className="text-gold">•</span> Live Concerts &amp; Corporate Coverage{' '}
              <span className="text-gold">•</span> Individual, Group &amp; Couple Photography{' '}
              <span className="text-gold">•</span>
            </span>
          ))}
        </div>
      </div>

      {/* 2. Sticky Editorial Header (68px) */}
      <header className="sticky top-0 z-40 border-b border-light-hairline dark:border-dark-hairline bg-light-surface/95 dark:bg-dark-canvas/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto h-[68px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          <a
            href="#hero"
            className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-gold rounded py-1"
            aria-label="Charitha Dissanayaka Photography Home"
          >
            <BrandLogo size="md" className="h-9 sm:h-11" />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas/70 dark:bg-dark-surface/80 shrink-0"
          >
            {[
              { href: '#work', label: 'WORK' },
              { href: '#packages', label: 'PACKAGES' },
              { href: '#reviews', label: 'REVIEWS' },
              { href: '#contact', label: 'CONTACT' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-1.5 rounded-full text-[12px] leading-4 tracking-[1.2px] font-semibold uppercase text-light-muted dark:text-dark-muted hover:text-gold hover:bg-gold/10 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-surface text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors"
            >
              <MdIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[18px]" />
            </button>
            <Link
              href="/pay-balance"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 sm:py-2.5 rounded-full border border-gold/60 bg-light-canvas/70 dark:bg-dark-surface/80 text-gold text-[12px] leading-4 font-bold uppercase tracking-wider whitespace-nowrap hover:bg-gold hover:text-on-gold transition-colors"
            >
              Pay Balance
            </Link>
            <button
              type="button"
              onClick={() => openBooking('Graduation')}
              className="inline-flex items-center justify-center px-3 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gold text-on-gold text-[12px] leading-4 font-bold uppercase tracking-wider whitespace-nowrap hover:opacity-90 transition-opacity"
            >
              Request a Shoot
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-surface text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
            >
              <MdIcon name={mobileMenuOpen ? 'close' : 'menu'} className="text-[18px]" />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2"
          >
            {[
              { href: '#work', label: 'WORK' },
              { href: '#packages', label: 'PACKAGES' },
              { href: '#reviews', label: 'REVIEWS' },
              { href: '#contact', label: 'CONTACT' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-1.5 rounded-full text-[12px] font-semibold uppercase text-light-ink dark:text-dark-ink hover:text-gold hover:bg-gold/10 transition-colors"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/pay-balance"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-1.5 rounded-full border border-gold/60 text-[12px] font-semibold uppercase text-gold hover:bg-gold hover:text-on-gold transition-colors"
            >
              PAY BALANCE
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* 3. Dynamic Split-Screen Hero */}
        <section
          id="hero"
          className="border-b border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-9 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col items-start gap-5 sm:gap-6 min-w-0">
              <h1 className="font-display text-[36px] leading-[36px] tracking-[-1.2px] font-extrabold sm:text-[44px] sm:leading-[42px] sm:tracking-[-1.5px] md:text-[72px] md:leading-[68px] md:tracking-[-2.2px] uppercase text-light-ink dark:text-dark-ink max-w-full">
                CAPTURE
                <br />
                EVERY
                <br />
                MILESTONE
                <br />
                <span className="inline-flex items-baseline min-h-[1em] text-gold whitespace-nowrap">
                  <span>{typeText}</span>
                  <span className="hero-caret" aria-hidden="true" />
                </span>
              </h1>

              <p className="font-sans text-[14px] leading-[22px] sm:text-[16px] sm:leading-[24px] text-light-muted dark:text-dark-muted max-w-xl">
                Graduation, Event, Birthday &amp; Portrait Photography in Sri Lanka.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openBooking('Graduation')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded bg-gold text-on-gold text-[12px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
                >
                  BOOK A SESSION
                </button>
                <Link
                  href="/pay-balance"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded border border-gold/70 bg-light-surface/80 dark:bg-dark-surface/80 text-gold text-[12px] font-bold uppercase tracking-wider hover:bg-gold hover:text-on-gold transition-colors whitespace-nowrap"
                >
                  <MdIcon name="payments" className="text-[16px]" />
                  <span>PAY REMAINING BALANCE</span>
                </Link>
              </div>
              <p className="font-sans text-[13px] leading-[19px] text-light-muted dark:text-dark-muted">
                Already paid your 50% advance? Use your booking reference ID to settle your final
                balance online.
              </p>
            </div>

            <div
              className="lg:col-span-5 grid grid-cols-12 gap-3 items-center"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(galleryPhotos.findIndex((p) => p.id === heroSlots[0].id))}
                className="col-span-7 group relative rounded-lg overflow-hidden border border-light-hairline dark:border-dark-hairline bg-dark-surface aspect-[3/4] text-left focus-visible:outline-2 focus-visible:outline-gold"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={heroSlots[0].src}
                  alt={heroSlots[0].title}
                  className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-dark-canvas/85 border border-dark-hairline text-[12px] font-semibold text-dark-ink truncate max-w-[calc(100%-1.5rem)]">
                  {heroSlots[0].title}
                </span>
              </button>

              <div className="col-span-5 flex flex-col gap-3 pt-6">
                {heroSlots.slice(1).map((slot, sIdx) => (
                  <button
                    key={sIdx}
                    type="button"
                    onClick={() => setLightboxIdx(galleryPhotos.findIndex((p) => p.id === slot.id))}
                    className={`group relative rounded-lg overflow-hidden border border-light-hairline dark:border-dark-hairline bg-dark-surface ${
                      sIdx === 0 ? 'aspect-[4/3]' : 'aspect-[3/4]'
                    } text-left focus-visible:outline-2 focus-visible:outline-gold`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slot.src}
                      alt={slot.title}
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
                    />
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-dark-canvas/85 border border-dark-hairline text-[11px] font-semibold text-dark-ink truncate max-w-[calc(100%-1.25rem)]">
                      {slot.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Compact Trust Marquee Strip */}
        {marqueeEnabled && marqueePhrases.length > 0 && (
          <section
            aria-label="Studio highlights"
            className="border-b border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface overflow-hidden"
          >
            {marqueeMode === 'typewriter' ? (
              <div className="flex items-center justify-center py-4 px-4">
                <span className="text-[13px] font-semibold tracking-[0.4px] text-[#D4AF37]">
                  {marqueePhrases[0]}
                </span>
              </div>
            ) : (
              <div
                className={`${
                  marqueeMode === 'rtl' ? 'marquee-track' : 'marquee-track-ltr'
                } flex items-center py-4`}
              >
                {[0, 1, 2, 3].map((group) => (
                  <div
                    key={group}
                    aria-hidden={group > 0}
                    className="flex items-center gap-10 px-5 shrink-0"
                  >
                    {marqueePhrases.map((item) => (
                      <div
                        key={`${group}-${item}`}
                        className="flex items-center gap-2 whitespace-nowrap"
                      >
                        <span className="text-gold" aria-hidden="true">
                          •
                        </span>
                        <span className="text-[13px] font-semibold tracking-[0.4px] text-light-ink dark:text-dark-ink">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 5. #work Scroll-Reactive Photostream & Editorial Narrative Rail */}
        <section
          id="work"
          ref={workRef}
          className="border-b border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-hairline dark:border-dark-hairline"
              role="tablist"
              aria-label="Photostream categories"
            >
              {PHOTO_CATEGORIES.map((cat) => {
                const active = activePhotoCategory === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActivePhotoCategory(cat)}
                    className={
                      active
                        ? 'px-3.5 py-1.5 rounded-md text-[12px] font-semibold uppercase tracking-[1.2px] bg-gold text-on-gold transition-colors'
                        : 'px-3.5 py-1.5 rounded-md text-[12px] font-semibold uppercase tracking-[1.2px] text-light-muted dark:text-dark-muted hover:text-light-ink dark:hover:text-dark-ink hover:bg-light-canvas dark:hover:bg-dark-canvas transition-colors'
                    }
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-3">
            <div className="h-0.5 w-full bg-light-hairline dark:bg-dark-hairline">
              <div
                className="h-full bg-gold transition-all duration-150"
                style={{ width: `${scrollPct}%` }}
              />
            </div>
          </div>

          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 grid grid-cols-1 lg:grid-cols-[68fr_32fr] gap-6 lg:gap-8 items-stretch">
            <div className="min-w-0 flex flex-col">
              <div className="photostream-justified">
                {orderedPhotos.map((photo) => {
                  const isMatch =
                    activePhotoCategory === 'All' || photo.category === activePhotoCategory
                  const originalIdx = galleryPhotos.findIndex((p) => p.id === photo.id)
                  return (
                    <article
                      key={photo.id}
                      onClick={() => setLightboxIdx(originalIdx)}
                      style={{ '--ratio': photo.ratio } as CSSProperties}
                      className={`photo-tile group ${!isMatch ? 'is-dimmed' : ''}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.src} alt={photo.title} />
                      <div className="absolute inset-0 border border-transparent group-hover:border-gold/80 transition-all bg-gradient-to-t from-dark-canvas/90 via-dark-canvas/15 to-transparent opacity-0 group-hover:opacity-100 flex items-end justify-between gap-2 p-2.5">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-mono text-[12px] text-gold truncate">{photo.meta}</span>
                          <h2 className="text-[13px] font-semibold text-dark-ink truncate">
                            {photo.title}
                          </h2>
                        </div>
                        <span className="bg-dark-canvas/75 p-1.5 rounded-full shrink-0 text-dark-ink">
                          <MdIcon name="open_in_full" className="text-[16px]" />
                        </span>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>

            <aside
              className="order-first lg:order-none min-w-0 lg:sticky lg:top-24 self-start py-2 lg:py-16 flex items-center"
              aria-label="Gallery editorial typewriter"
            >
              <div className="relative pl-4 sm:pl-6 h-full flex flex-col justify-center items-start gap-2.5 sm:gap-4">
                <div
                  className="absolute left-0 top-0 bottom-0 w-0.5 bg-light-hairline dark:bg-dark-hairline overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="w-full bg-gold transition-all duration-200"
                    style={{ height: `${scrollPct}%` }}
                  />
                </div>

                <h3
                  className="font-display text-[28px] leading-[30px] font-extrabold sm:text-[44px] sm:leading-[42px] uppercase text-light-ink dark:text-dark-ink tracking-tight"
                  aria-live="polite"
                >
                  <span className="block">{displayedChapter.lines[0]}</span>
                  <span className="block">{displayedChapter.lines[1]}</span>
                  <span className="block">{displayedChapter.lines[2]}</span>
                  <span className="inline-flex items-baseline min-h-[1em] text-gold whitespace-nowrap">
                    <span>{displayedChapter.lines[3]}</span>
                    <span className="hero-caret" aria-hidden="true" />
                  </span>
                </h3>

                <p className="text-[13px] sm:text-[14px] leading-[22px] text-light-muted dark:text-dark-muted max-w-xs">
                  {displayedChapter.subline}
                </p>
              </div>
            </aside>
          </div>

          <div className="pb-6 flex justify-center">
            <Link
              href="/gallery"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-light-ink dark:text-dark-ink hover:text-gold transition-colors"
            >
              <span>Complete Archive</span>
              <MdIcon name="arrow_forward" className="text-[16px]" />
            </Link>
          </div>
        </section>

        {/* 6. #reviews Spotlight & Interactive Story Deck */}
        <section
          id="reviews"
          className="border-b border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 sm:py-16 flex flex-col gap-6 sm:gap-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
                    CLIENT FEEDBACK
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold/10 border border-gold/30 font-mono text-[12px] text-gold">
                    5.0 ★ · Verified Clients
                  </span>
                </div>
                <h2 className="font-display text-[26px] leading-[32px] md:text-[36px] md:leading-[42px] font-bold tracking-[-0.9px] text-light-ink dark:text-dark-ink">
                  Words from Happy Clients
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-hairline dark:border-dark-hairline"
                  role="tablist"
                  aria-label="Filter client feedback"
                >
                  {REVIEW_FILTERS.map((cat) => {
                    const active = reviewFilter === cat
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setReviewFilter(cat)
                          setActiveReviewIdx(0)
                        }}
                        className={
                          active
                            ? 'px-2.5 sm:px-3 py-1.5 rounded-md text-[12px] font-semibold uppercase bg-gold text-on-gold transition-colors'
                            : 'px-2.5 sm:px-3 py-1.5 rounded-md text-[12px] font-semibold uppercase text-light-muted dark:text-dark-muted hover:text-light-ink dark:hover:text-dark-ink transition-colors'
                        }
                      >
                        {cat}
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/reviews'
                  }}
                  className="group inline-flex items-center gap-2 px-4 py-2 rounded-full border border-gold/50 bg-light-surface dark:bg-dark-surface text-light-ink dark:text-dark-ink hover:bg-gold hover:text-on-gold text-[13px] font-semibold transition-colors"
                >
                  <MdIcon name="rate_review" className="text-[16px] text-gold group-hover:text-on-gold" />
                  <span>Leave a Review</span>
                </button>
              </div>
            </div>

            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch"
              onMouseEnter={() => setReviewPaused(true)}
              onMouseLeave={() => setReviewPaused(false)}
            >
              <div className="lg:col-span-7 relative rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-hairline dark:border-dark-hairline p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 sm:gap-8 overflow-hidden min-h-[280px] sm:min-h-[340px]">
                <span
                  className="pointer-events-none select-none absolute -top-4 right-4 sm:right-6 font-display text-[100px] sm:text-[140px] leading-none text-gold/10"
                  aria-hidden="true"
                >
                  ”
                </span>

                <div className="flex flex-wrap items-center justify-between gap-2.5 relative z-10">
                  <div className="flex items-center gap-0.5 text-gold shrink-0" aria-label={`${currentReview.rating} stars`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <MdIcon
                        key={n}
                        name="star"
                        fill={n <= currentReview.rating}
                        className={`text-[18px] ${n <= currentReview.rating ? 'text-gold' : 'text-light-muted dark:text-dark-muted'}`}
                      />
                    ))}
                  </div>
                  <span className="px-2.5 sm:px-3 py-1 rounded-full bg-light-canvas dark:bg-dark-canvas border border-gold/40 font-mono text-[12px] uppercase text-gold max-w-full truncate">
                    {currentReview.category.toUpperCase()} · {currentReview.venue.toUpperCase()}
                  </span>
                </div>

                <blockquote className="relative z-10 font-display text-[20px] leading-[28px] font-bold sm:text-[24px] sm:leading-[30px] text-light-ink dark:text-dark-ink">
                  “{currentReview.text}”
                </blockquote>

                <div className="relative z-10 pt-4 sm:pt-5 border-t border-light-hairline dark:border-dark-hairline flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gold/15 border border-gold/50 flex items-center justify-center font-display text-[16px] font-semibold text-gold shrink-0">
                      {getInitials(currentReview.name)}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[13px] font-semibold text-light-ink dark:text-dark-ink truncate">
                        {currentReview.name}
                      </span>
                      <span className="font-mono text-[12px] text-light-muted dark:text-dark-muted truncate">
                        {currentReview.venue} · Verified Client
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[12px] text-light-muted dark:text-dark-muted mr-1 tabular-nums">
                      {curRevNum} / {totRevNum}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveReviewIdx((i) => (i - 1 + filteredReviews.length) % filteredReviews.length)
                      }
                      aria-label="Previous client review"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
                    >
                      <MdIcon name="chevron_left" className="text-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveReviewIdx((i) => (i + 1) % filteredReviews.length)}
                      aria-label="Next client review"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink hover:border-gold hover:text-gold transition-colors"
                    >
                      <MdIcon name="chevron_right" className="text-[18px]" />
                    </button>
                  </div>
                </div>

                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-light-hairline dark:bg-dark-hairline"
                  aria-hidden="true"
                >
                  <div className="h-full bg-gold transition-all duration-300" style={{ width: `${reviewPct}%` }} />
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 justify-between">
                {filteredReviews.slice(0, 4).map((item, idx) => {
                  const isActive = idx === activeReviewIdx % filteredReviews.length
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveReviewIdx(idx)}
                      className={
                        isActive
                          ? 'w-full text-left p-4 rounded-xl bg-light-surface dark:bg-dark-surface border border-gold transition-all flex flex-col gap-2 shadow-sm'
                          : 'w-full text-left p-4 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-hairline dark:border-dark-hairline hover:border-gold/60 transition-all flex flex-col gap-2 opacity-80 hover:opacity-100'
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[11px] shrink-0 ${
                              isActive ? 'bg-gold text-on-gold' : 'bg-gold/15 text-gold'
                            }`}
                          >
                            {getInitials(item.name)}
                          </span>
                          <span className="text-[13px] font-semibold text-light-ink dark:text-dark-ink truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-light-canvas dark:bg-dark-canvas border border-light-hairline dark:border-dark-hairline text-[11px] font-semibold uppercase text-gold shrink-0">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[13px] leading-[19px] text-light-muted dark:text-dark-muted line-clamp-2">
                        “{item.text}”
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 7. #packages 4-Card Selector */}
        <section
          id="packages"
          className="border-b border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 flex flex-col gap-6 sm:gap-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[12px] font-semibold uppercase tracking-widest text-gold">
                    SESSION PACKAGES
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gold/10 border border-gold/30 font-mono text-[12px] text-gold">
                    Photography Only · Islandwide Sri Lanka
                  </span>
                </div>
                <h2 className="font-display text-[26px] leading-[32px] md:text-[36px] md:leading-[42px] font-bold tracking-[-0.9px] text-light-ink dark:text-dark-ink">
                  Tailored Sessions, Crafted in Light
                </h2>
              </div>
              <p className="text-[13px] leading-[19px] text-light-muted dark:text-dark-muted max-w-md">
                Tap a session to step inside—shape your format, pick your venue,
                and build your custom quote.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" role="tablist">
              {resolvedPackages.map((card) => {
                const active = selectedPkgId === card.id
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSelectedPkgId(card.id)
                      setPkgFormatIdx(0)
                      setPkgModalOpen(true)
                    }}
                    className={
                      active
                        ? 'group relative h-44 sm:h-52 rounded-2xl overflow-hidden text-left border-2 border-gold ring-2 ring-gold/25 transition-all duration-300'
                        : 'group relative h-44 sm:h-52 rounded-2xl overflow-hidden text-left border border-light-hairline dark:border-dark-hairline hover:border-gold/70 transition-all duration-300'
                    }
                  >
                    {(() => {
                      const coverSrc = packageCovers?.[card.id] || card.img
                      if (!coverSrc || failedPkgCovers[card.id]) {
                        return (
                          <div className="absolute inset-0 flex items-center justify-center bg-[#1C1C21]">
                            <svg
                              className="h-8 w-8 text-[#D4AF37]/40"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                              <circle cx="12" cy="13" r="3" />
                            </svg>
                          </div>
                        )
                      }
                      return (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={coverSrc}
                          alt={card.cardTitle}
                          onError={() =>
                            setFailedPkgCovers((prev) => ({
                              ...prev,
                              [card.id]: true,
                            }))
                          }
                          className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${
                            active ? '' : 'opacity-85 group-hover:opacity-100'
                          }`}
                        />
                      )
                    })()}
                    <div className="absolute inset-0 bg-gradient-to-t from-dark-canvas via-dark-canvas/55 to-dark-canvas/15" />
                    <div className="relative h-full p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full bg-dark-canvas/85 border font-mono text-[11px] uppercase text-gold whitespace-nowrap ${
                            active ? 'border-gold/50' : 'border-dark-hairline'
                          }`}
                        >
                          {card.badge}
                        </span>
                        <span
                          className={
                            active
                              ? 'px-2 py-0.5 rounded-full bg-gold text-on-gold text-[10px] uppercase font-bold whitespace-nowrap'
                              : 'px-2 py-0.5 rounded-full bg-dark-canvas/80 border border-dark-hairline text-[10px] uppercase text-dark-ink/90 whitespace-nowrap'
                          }
                        >
                          {card.tag}
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-display text-[18px] font-bold text-dark-ink">
                          {card.cardTitle}
                        </span>
                        <div className="flex items-end justify-between gap-2">
                          <span className="text-[13px] text-dark-ink/80">{card.cardSubtitle}</span>
                          <span className="inline-flex shrink-0 items-center rounded-full border border-[#D4AF37]/50 bg-[#141416]/85 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#D4AF37] transition-all duration-300 motion-reduce:transition-none sm:translate-y-0.5 sm:opacity-75 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
                            Tailor Inside ↗
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* 8. #contact Conversion Banner */}
        <section
          id="contact"
          className="border-b border-light-hairline dark:border-dark-hairline bg-light-surface dark:bg-dark-surface"
        >
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center flex flex-col items-center gap-6">
            <h2 className="font-display text-[26px] leading-[32px] md:text-[36px] md:leading-[42px] font-bold tracking-[-0.9px] text-light-ink dark:text-dark-ink">
              Ready to Capture Your Next Milestone?
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openBooking('Graduation')}
                className="inline-flex items-center justify-center px-6 py-3 rounded bg-gold text-on-gold text-[13px] font-semibold hover:opacity-90 transition-opacity"
              >
                Book a Session
              </button>
              <a
                href="https://wa.me/94773028797"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink text-[13px] font-semibold hover:border-gold hover:text-gold transition-colors"
              >
                <svg className="w-4 h-4 fill-current text-gold shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.81 14.12c-.25.7-1.45 1.34-2.01 1.42-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.05.91 2.2.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.65-.08.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.34.07.12.07.7-.18 1.4Z" />
                </svg>
                <span>WhatsApp Quick Chat</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* 9. 3-Column Editorial Footer */}
      <footer className="bg-light-surface dark:bg-dark-surface border-t border-light-hairline dark:border-dark-hairline">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 pb-8 border-b border-light-hairline dark:border-dark-hairline">
            <div className="sm:col-span-2 md:col-span-5 flex flex-col gap-3">
              <a href="#hero" className="inline-flex items-center w-fit shrink-0" aria-label="Home">
                <BrandLogo size="md" />
              </a>
              <p className="text-[13px] leading-[19px] text-light-muted dark:text-dark-muted max-w-sm">
                Editorial convocation, live event, birthday, and portrait photography across
                Colombo, NSBM, BMICH, and islandwide Sri Lanka.
              </p>
            </div>

            <div className="md:col-span-3 flex flex-col gap-2.5">
              <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
                Studio Navigation
              </span>
              <nav aria-label="Footer navigation" className="flex flex-col gap-2">
                <a href="#work" className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit">
                  Featured Work
                </a>
                <a href="#packages" className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit">
                  Session Packages
                </a>
                <a href="#reviews" className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit">
                  Client Reviews
                </a>
                <a href="#contact" className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit">
                  Book &amp; Contact
                </a>
                <Link href="/pay-balance" className="text-[13px] text-gold hover:underline transition-colors w-fit">
                  Pay Remaining Balance
                </Link>
              </nav>
            </div>

            <div className="md:col-span-4 flex flex-col gap-3">
              <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
                Direct Connect
              </span>
              <p className="font-mono text-[12px] text-light-ink dark:text-dark-ink">
                Colombo · Islandwide Coverage · +94 77 302 8797
              </p>
              <div className="flex items-center gap-2.5 pt-1">
                <a
                  href="https://www.instagram.com/charithadissanayakaphotography/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
                  </svg>
                </a>
                <a
                  href="https://web.facebook.com/profile.php?id=61579812658689"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
                  </svg>
                </a>
                <a
                  href="https://wa.me/94773028797"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-gold hover:border-gold transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.81 14.12c-.25.7-1.45 1.34-2.01 1.42-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.05.91 2.2.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.65-.08.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.34.07.12.07.7-.18 1.4Z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p className="text-[13px] text-light-muted dark:text-dark-muted">
              © 2026 Charitha Dissanayaka Photography. All rights reserved.
            </p>
            <span className="font-mono text-[12px] text-light-muted dark:text-dark-muted">
              Photography Only · Sri Lanka
            </span>
          </div>
        </div>
      </footer>

      {/* Package Configurator Modal */}
      {pkgModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-dark-canvas/85 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pkg-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPkgModalOpen(false)
          }}
        >
          <div className="relative w-full max-w-4xl max-h-[92dvh] overflow-y-auto lg:overflow-hidden rounded-t-2xl sm:rounded-2xl border border-gold/40 bg-light-surface dark:bg-dark-surface shadow-2xl grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <button
              type="button"
              onClick={() => setPkgModalOpen(false)}
              aria-label="Close package configurator"
              className="absolute top-3 right-3 sm:top-3.5 sm:right-3.5 z-20 w-9 h-9 rounded-full bg-dark-canvas/80 border border-dark-hairline text-dark-ink hover:border-gold hover:text-gold flex items-center justify-center transition-colors"
            >
              <MdIcon name="close" className="text-[18px]" />
            </button>

            <div className="lg:col-span-5 relative min-h-[200px] sm:min-h-[240px] lg:min-h-[460px] bg-[#1C1C21] overflow-hidden border-b lg:border-b-0 lg:border-r border-light-hairline dark:border-dark-hairline">
              {(() => {
                const modalCoverSrc = packageCovers?.[activePkg.id] || activePkg.img
                if (!modalCoverSrc || failedPkgCovers[activePkg.id]) {
                  return (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#1C1C21]">
                      <svg
                        className="h-10 w-10 text-[#D4AF37]/40"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                        <circle cx="12" cy="13" r="3" />
                      </svg>
                    </div>
                  )
                }
                return (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={modalCoverSrc}
                    alt={`${activePkg.title} preview`}
                    onError={() =>
                      setFailedPkgCovers((prev) => ({
                        ...prev,
                        [activePkg.id]: true,
                      }))
                    }
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )
              })()}
              <div className="absolute inset-0 bg-gradient-to-t from-dark-canvas via-dark-canvas/55 to-dark-canvas/15" />
              <div className="relative h-full p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
                  <span className="px-2.5 py-1 rounded-full bg-dark-canvas/85 border border-gold/50 text-gold font-mono text-[11px] uppercase whitespace-nowrap">
                    {activePkg.badge}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-gold text-on-gold text-[10px] uppercase font-bold whitespace-nowrap">
                    {activePkg.tag}
                  </span>
                </div>

                <div>
                  <h3 id="pkg-modal-title" className="font-display text-[24px] font-bold text-dark-ink">
                    {activePkg.title}
                  </h3>
                  <p className="text-[13px] text-dark-ink/85 mt-1">{activePkg.desc}</p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handlePkgSubmit}
              className="lg:col-span-7 p-4 sm:p-6 lg:p-8 flex flex-col justify-between gap-5 sm:gap-6"
            >
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 pr-8">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-light-muted dark:text-dark-muted">
                      {activePkg.tierHeading}
                    </span>
                    <span className="font-mono text-[12px] text-gold">{activePkg.formatNote}</span>
                  </div>
                  <p className="text-xs text-light-muted dark:text-dark-muted">
                    {activePkg.helperText}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activePkg.formats.map((fmt, idx) => {
                      const active = idx === pkgFormatIdx
                      return (
                        <button
                          key={fmt.label}
                          type="button"
                          onClick={() => setPkgFormatIdx(idx)}
                          className={
                            active
                              ? 'px-4 py-2 rounded-full border border-gold bg-gold/15 text-gold text-[13px] font-semibold transition-colors'
                              : 'px-4 py-2 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink hover:border-gold text-[13px] font-semibold transition-colors'
                          }
                        >
                          {fmt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="pkg-location-input"
                      className="text-[12px] font-semibold uppercase tracking-wider text-light-muted dark:text-dark-muted"
                    >
                      {activePkg.locationLabel}
                    </label>
                    <span className="font-mono text-[12px] text-gold">
                      {activePkg.locationRegionTag}
                    </span>
                  </div>
                  <div className="relative">
                    <MdIcon
                      name="location_on"
                      className="text-[18px] text-gold pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                    />
                    <input
                      id="pkg-location-input"
                      type="text"
                      value={pkgLocation}
                      onChange={(e) => setPkgLocation(e.target.value)}
                      placeholder={activePkg.locationPlaceholder}
                      className="w-full rounded-xl border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-ink dark:text-dark-ink placeholder:text-light-muted dark:placeholder:text-dark-muted text-[14px] pl-10 pr-3.5 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus:border-gold transition-colors"
                    />
                  </div>
                  {activePkg.quickPickLocations.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="font-mono text-[12px] text-light-muted dark:text-dark-muted mr-1">
                        Quick pick:
                      </span>
                      {activePkg.quickPickLocations.map((chip) => {
                        const active = pkgLocation === chip.value
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setPkgLocation(chip.value)}
                            className={
                              active
                                ? 'px-2.5 py-1 rounded-full border border-gold bg-gold/10 text-gold font-mono text-[12px] transition-colors'
                                : 'px-2.5 py-1 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas hover:border-gold text-light-muted dark:text-dark-muted hover:text-gold font-mono text-[12px] transition-colors'
                            }
                          >
                            {chip.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-light-canvas dark:bg-dark-canvas border border-light-hairline dark:border-dark-hairline rounded-xl p-4 sm:p-5 flex flex-col gap-3">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-light-muted dark:text-dark-muted">
                    03. INCLUDED IN YOUR SELECTION
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                    {activeFormat.included.map((line) => (
                      <div key={line} className="flex items-center gap-2 text-[13px] text-light-ink dark:text-dark-ink">
                        <MdIcon name="check_circle" className="text-[16px] text-gold shrink-0" />
                        <span>{line}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-light-hairline dark:border-dark-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-light-muted dark:text-dark-muted">
                    QUOTATION
                  </span>
                  <span className="font-display text-[24px] font-bold text-gold">
                    {activePkg.quotationLabel}
                  </span>
                  <span className="text-[12px] text-light-muted dark:text-dark-muted">
                    {activePkg.quotationSubtext}
                  </span>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center px-7 py-3.5 rounded-full bg-gold text-on-gold text-[13px] font-bold hover:opacity-90 transition-opacity shrink-0"
                >
                  {activePkg.ctaLabel}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxPhoto && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-dark-canvas/95 flex flex-col justify-between p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null)
          }}
        >
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full bg-gold text-on-gold text-[12px] font-semibold uppercase">
              {lightboxPhoto.category}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close lightbox"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface border border-dark-hairline text-dark-ink hover:border-gold"
            >
              <MdIcon name="close" className="text-[18px]" />
            </button>
          </div>
          <div className="relative flex-1 flex items-center justify-center gap-3 sm:gap-5 my-4 min-h-0 w-full max-w-[1440px] mx-auto">
            <button
              type="button"
              onClick={() =>
                setLightboxIdx((lightboxIdx - 1 + galleryPhotos.length) % galleryPhotos.length)
              }
              aria-label="Previous photo"
              className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-full bg-[#141417]/95 text-white border border-white/15 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 rotate-180"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
            <div className="flex-1 min-w-0 flex items-center justify-center max-h-[75vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxPhoto.src}
                alt={lightboxPhoto.title}
                className="max-h-[75vh] max-w-full w-auto object-contain rounded"
              />
            </div>
            <button
              type="button"
              onClick={() => setLightboxIdx((lightboxIdx + 1) % galleryPhotos.length)}
              aria-label="Next photo"
              className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-full bg-[#141417]/95 text-white border border-white/15 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
          <div className="max-w-[1440px] w-full mx-auto pt-3 border-t border-dark-hairline flex flex-wrap items-center justify-between gap-4">
            <h3 className="font-display text-[16px] font-semibold text-dark-ink">
              {lightboxPhoto.title}
            </h3>
            <button
              type="button"
              onClick={() => {
                setLightboxIdx(null)
                openBooking('Graduation')
              }}
              className="px-4 py-2 rounded bg-gold text-on-gold text-[13px] font-semibold hover:opacity-90"
            >
              Book a Similar Shoot
            </button>
          </div>
        </div>
      )}

    </div>
  )
}
