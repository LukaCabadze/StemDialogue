using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using StemDialogue.Application.Abstractions;
using StemDialogue.Domain.Ambassadors;
using StemDialogue.Domain.Common;
using StemDialogue.Domain.Events;
using StemDialogue.Domain.Media;
using StemDialogue.Domain.News;
using StemDialogue.Domain.People;
using StemDialogue.Domain.Resources;
using StemDialogue.Domain.Taxonomy;
using Motif = StemDialogue.Infrastructure.Persistence.Seed.TestArt.Motif;

namespace StemDialogue.Infrastructure.Persistence.Seed;

/// <summary>
/// Fictional content for trying the public site locally (development only, slugs start with
/// <c>test-</c>): participants, STEM Saturdays with recordings, news, ambassador activities and a
/// resource library with five videos. Images are generated SVG illustrations and documents are
/// small generated PDFs; the videos are Blender Foundation open movies on YouTube (CC BY).
/// Runs once: skipped when the marker resource already exists.
/// </summary>
internal sealed class TestContentSeeder(AppDbContext db, IFileStorage storage, DateTime nowUtc)
{
    private const string Marker = "test-video-01";
    private const string Btu = "ბიზნესისა და ტექნოლოგიების უნივერსიტეტი";
    private const string BtuEn = "Business and Technology University";
    private const string Atsu = "აკაკი წერეთლის სახელმწიფო უნივერსიტეტი";
    private const string AtsuEn = "Akaki Tsereteli State University";

    private int _art;

    public async Task<bool> SeedAsync(CancellationToken ct)
    {
        var project = await db.Projects.FirstAsync(p => p.Slug == School2UniversitySeed.Slug, ct);
        if (await db.Resources.AnyAsync(r => r.Slug == Marker, ct)) return false;

        var disciplines = await db.Disciplines.ToDictionaryAsync(d => d.Slug, ct);
        var math = disciplines["mathematics-physics"];
        var bio = disciplines["chemistry-biology"];
        var cs = disciplines["computer-science-ai"];
        var eng = disciplines["engineering-technology"];
        var health = disciplines["health-life-sciences"];

        var tags = new[]
        {
            Tag("test-experiment", "ექსპერიმენტი", "Experiment"),
            Tag("test-robotics", "რობოტიკა", "Robotics"),
            Tag("test-space", "კოსმოსი", "Space"),
            Tag("test-data", "მონაცემები", "Data"),
        };
        db.Tags.AddRange(tags);
        var (experiment, robotics, space, data) = (tags[0], tags[1], tags[2], tags[3]);

        // ---------- People ----------
        var today = DateOnly.FromDateTime(nowUtc);
        Person Person(string slug, string ka, string en, string titleKa, string titleEn, bool btu, Discipline field, string bioKa, string bioEn, params PersonRole[] roles)
        {
            var person = new Person
            {
                Slug = slug,
                FullName = new(ka, en),
                AcademicTitle = new(titleKa, titleEn),
                Organization = btu ? new(Btu, BtuEn) : new(Atsu, AtsuEn),
                ShortBio = new(bioKa, bioEn),
                Biography = new(
                    $"<p>{bioKa}</p><p>STEM შაბათობებზე მოსწავლეებს უყვება, როგორ იბადება კვლევითი კითხვა და როგორ მოწმდება ის ექსპერიმენტით.</p>",
                    $"<p>{bioEn}</p><p>At STEM Saturdays they show students how a research question is born and tested by experiment.</p>"),
                Contribution = new("ატარებს შეხვედრებს და ეხმარება მოსწავლეებს საკუთარი პროექტების დაგეგმვაში.", "Leads meetings and helps students plan their own projects."),
                Status = PublicationStatus.Published,
            };
            person.Disciplines.Add(field);
            foreach (var role in roles)
                person.Roles.Add(new PersonRoleAssignment { PersonId = person.Id, ProjectId = project.Id, Role = role, StartDate = today.AddMonths(-3) });
            db.People.Add(person);
            return person;
        }

        var ana = Person("test-ana-beridze", "ანა ბერიძე", "Ana Beridze", "ბიოლოგიის დოქტორი", "PhD in Biology", false, bio,
            "იკვლევს უჯრედის გენეტიკას და დნმ-ის აღდგენის მექანიზმებს.", "Studies cell genetics and DNA repair.", PersonRole.Researcher);
        var davit = Person("test-davit-kapanadze", "დავით კაპანაძე", "Davit Kapanadze", "კომპიუტერული მეცნიერების დოქტორი", "PhD in Computer Science", true, cs,
            "მუშაობს მანქანურ სწავლებასა და ქართულენოვან ენობრივ მოდელებზე.", "Works on machine learning and Georgian language models.", PersonRole.Researcher);
        var mariam = Person("test-mariam-lomidze", "მარიამ ლომიძე", "Mariam Lomidze", "ფიზიკის დოქტორი", "PhD in Physics", false, math,
            "ასტროფიზიკოსი; იკვლევს ცვლად ვარსკვლავებს.", "Astrophysicist studying variable stars.", PersonRole.Researcher);
        var levan = Person("test-levan-gelashvili", "ლევან გელაშვილი", "Levan Gelashvili", "ინჟინერიის დოქტორი", "PhD in Engineering", true, eng,
            "სამშენებლო კონსტრუქციებისა და რობოტიკის სპეციალისტი.", "Specialist in structures and robotics.", PersonRole.Researcher, PersonRole.Mentor);
        var nino = Person("test-nino-japaridze", "ნინო ჯაფარიძე", "Nino Japaridze", "მედიცინის დოქტორი", "MD", false, health,
            "კარდიოლოგი; ასწავლის ჯანმრთელობის საფუძვლებს.", "Cardiologist who teaches health basics.", PersonRole.Mentor);
        var giorgi = Person("test-giorgi-maisuradze", "გიორგი მაისურაძე", "Giorgi Maisuradze", "მაგისტრი", "MSc", true, cs,
            "პროგრამისტი და მოსწავლეთა ოლიმპიადების მწვრთნელი.", "Software engineer and olympiad coach.", PersonRole.Mentor);
        var tamar = Person("test-tamar-khutsishvili", "თამარ ხუციშვილი", "Tamar Khutsishvili", "ქიმიის მაგისტრი", "MSc in Chemistry", false, bio,
            "ლაბორატორიული ექსპერიმენტების ხელმძღვანელი.", "Runs hands-on lab experiments.", PersonRole.Mentor);
        var irakli = Person("test-irakli-tsiklauri", "ირაკლი წიკლაური", "Irakli Tsiklauri", "მათემატიკის დოქტორი", "PhD in Mathematics", true, math,
            "გამოყენებითი მათემატიკა და მონაცემთა ანალიზი.", "Applied mathematics and data analysis.", PersonRole.Researcher);
        var people = new[] { ana, davit, mariam, levan, nino, giorgi, tamar, irakli };
        for (var i = 0; i < people.Length; i++)
            people[i].Photo = await ImageAsync($"{people[i].Slug}.svg", TestArt.Portrait(i), 640, 640, people[i].FullName.Ka, people[i].FullName.En!, ct);

        // ---------- Events ----------
        var saturday = nowUtc.Date.AddDays(((int)DayOfWeek.Saturday - (int)nowUtc.DayOfWeek + 7) % 7).AddHours(8); // 12:00 Tbilisi

        async Task<Event> EventAsync(string slug, string ka, string en, string summaryKa, string summaryEn, DateTime startsAt, EventFormat format,
            string venueKa, string venueEn, Discipline field, Motif motif, string? recording, params (Person Person, EventParticipantRole Role)[] participants)
        {
            var past = startsAt < nowUtc;
            var item = new Event
            {
                ProjectId = project.Id,
                Slug = slug,
                Type = slug.Contains("workshop", StringComparison.Ordinal) ? EventType.Workshop : EventType.StemSaturday,
                Title = new(ka, en),
                Summary = new(summaryKa, summaryEn),
                Description = new(
                    $"<p>{summaryKa}</p><p>შეხვედრა განკუთვნილია IX–XII კლასის მოსწავლეებისთვის. მონაწილეები დასვამენ კითხვებს, ჩაატარებენ მცირე ექსპერიმენტს და გაეცნობიან მკვლევრის ყოველდღიურ საქმეს.</p>",
                    $"<p>{summaryEn}</p><p>For grade 9–12 students. Participants ask questions, run a small experiment and see a researcher's everyday work.</p>"),
                StartsAtUtc = startsAt,
                EndsAtUtc = startsAt.AddHours(2),
                Format = format,
                Venue = new(venueKa, venueEn),
                StreamUrl = format == EventFormat.InPerson ? null : "https://meet.example.org/stem-saturday",
                RegistrationUrl = past ? null : "https://forms.gle/example",
                Status = past ? EventStatus.Completed : EventStatus.Planned,
                CompletedAtUtc = past ? startsAt.AddHours(2) : null,
                Recap = past
                    ? new("<p>შეხვედრას 120-ზე მეტი მოსწავლე დაესწრო. ჩანაწერი და მასალები ქვემოთაა.</p>", "<p>More than 120 students attended. The recording and materials are below.</p>")
                    : new(),
                RecordingUrl = recording,
                Publication = PublicationStatus.Published,
                FirstPublishedAtUtc = startsAt.AddDays(-14),
            };
            item.CoverImage = await ImageAsync($"{slug}.svg", TestArt.Cover(Next(), 1600, 1000, motif), 1600, 1000, ka, en, ct);
            item.Disciplines.Add(field);
            for (var i = 0; i < participants.Length; i++)
                item.Participants.Add(new EventParticipant { EventId = item.Id, PersonId = participants[i].Person.Id, Role = participants[i].Role, SortOrder = i });
            if (past)
            {
                for (var i = 0; i < 3; i++)
                {
                    var photo = await ImageAsync($"{slug}-gallery-{i + 1}.svg", TestArt.Cover(Next(), 1200, 800, i == 1 ? Motif.Stage : motif), 1200, 800, $"{ka} — ფოტო {i + 1}", $"{en}: photo {i + 1}", ct);
                    item.Gallery.Add(new EventGalleryItem { EventId = item.Id, MediaAsset = photo, MediaAssetId = photo.Id, SortOrder = i });
                }
            }
            db.Events.Add(item);
            return item;
        }

        var ai = await EventAsync("test-saturday-ai", "ხელოვნური ინტელექტი: როგორ სწავლობს მანქანა?", "Artificial intelligence: how does a machine learn?",
            "ვნახეთ, როგორ ცნობს ნეირონული ქსელი სურათებს და სად ცდება.", "How a neural network recognises pictures, and where it gets them wrong.",
            saturday.AddDays(-70), EventFormat.Online, "ონლაინ", "Online", cs, Motif.Circuit, "https://www.youtube.com/watch?v=TLkA0RELQ1g",
            (davit, EventParticipantRole.Speaker), (giorgi, EventParticipantRole.Mentor), (irakli, EventParticipantRole.Moderator));
        var dna = await EventAsync("test-saturday-dna", "დნმ — სიცოცხლის კოდი", "DNA: the code of life",
            "მარწყვიდან დნმ-ის გამოყოფა სამზარეულოს საშუალებებით.", "Extracting DNA from strawberries with kitchen supplies.",
            saturday.AddDays(-56), EventFormat.Hybrid, "აკაკი წერეთლის სახელმწიფო უნივერსიტეტი, ქუთაისი", "Akaki Tsereteli State University, Kutaisi", bio, Motif.Molecule,
            "https://www.youtube.com/watch?v=Y-rmzh0PI3c", (ana, EventParticipantRole.Speaker), (tamar, EventParticipantRole.Mentor));
        var bridges = await EventAsync("test-saturday-bridges", "როგორ დგას ხიდები?", "How do bridges stand?",
            "ქაღალდის ხიდების შეჯიბრი და დატვირთვის გამოთვლა.", "A paper-bridge contest and load calculations.",
            saturday.AddDays(-42), EventFormat.InPerson, "ბიზნესისა და ტექნოლოგიების უნივერსიტეტი, თბილისი", "Business and Technology University, Tbilisi", eng, Motif.Bridge,
            "https://www.youtube.com/watch?v=YE7VzlLtp-4", (levan, EventParticipantRole.Speaker), (irakli, EventParticipantRole.Researcher), (giorgi, EventParticipantRole.Guest));
        var heart = await EventAsync("test-saturday-heart", "გული და ჯანმრთელობა", "The heart and health",
            "როგორ მუშაობს გული და რას გვეუბნება პულსი.", "How the heart works and what your pulse tells you.",
            saturday.AddDays(-28), EventFormat.InPerson, "აკაკი წერეთლის სახელმწიფო უნივერსიტეტი, ქუთაისი", "Akaki Tsereteli State University, Kutaisi", health, Motif.Waves,
            "https://www.youtube.com/watch?v=_cMxraX_5RE", (nino, EventParticipantRole.Speaker), (ana, EventParticipantRole.Researcher));
        var spaceEvent = await EventAsync("test-saturday-space", "კოსმოსი ტელესკოპის მიღმა", "Space beyond the telescope",
            "როგორ ვზომავთ მანძილს ვარსკვლავებამდე და რას გვიყვება სინათლე.", "How we measure the distance to stars and what light tells us.",
            saturday.AddDays(14), EventFormat.Hybrid, "ბიზნესისა და ტექნოლოგიების უნივერსიტეტი, თბილისი", "Business and Technology University, Tbilisi", math, Motif.Planet,
            null, (mariam, EventParticipantRole.Speaker), (irakli, EventParticipantRole.Moderator));
        var robots = await EventAsync("test-workshop-robots", "რობოტების სახელოსნო", "Robot workshop",
            "ავაწყოთ და დავაპროგრამოთ პატარა რობოტი, რომელიც ხაზს მიჰყვება.", "Build and program a small line-following robot.",
            saturday.AddDays(28), EventFormat.InPerson, "აკაკი წერეთლის სახელმწიფო უნივერსიტეტი, ქუთაისი", "Akaki Tsereteli State University, Kutaisi", eng, Motif.Circuit,
            null, (levan, EventParticipantRole.Speaker), (giorgi, EventParticipantRole.Mentor));
        ai.Tags.Add(data);
        bridges.Tags.Add(experiment);
        spaceEvent.Tags.Add(space);
        robots.Tags.Add(robotics);

        // ---------- News ----------
        async Task NewsAsync(string slug, string ka, string en, string summaryKa, string summaryEn, NewsCategory category, int daysAgo,
            int width, int height, Motif motif, Event? related, bool featured = false)
        {
            var article = new NewsArticle
            {
                ProjectId = project.Id,
                Slug = slug,
                Title = new(ka, en),
                Summary = new(summaryKa, summaryEn),
                Body = new(
                    $"<p>{summaryKa}</p><p>პროექტი „სამეცნიერო დიალოგი — სკოლიდან უნივერსიტეტამდე“ მოსწავლეებს მკვლევრებთან პირდაპირი საუბრის საშუალებას აძლევს. შეხვედრები ონლაინ და უნივერსიტეტებში იმართება.</p><p>დეტალური ინფორმაციისთვის ეწვიეთ შესაბამის გვერდს ან მოგვწერეთ.</p>",
                    $"<p>{summaryEn}</p><p>The project lets students talk directly with researchers. Meetings take place online and at the universities.</p><p>See the related page for details or write to us.</p>"),
                Category = category,
                Status = PublicationStatus.Published,
                PublishAtUtc = nowUtc.AddDays(-daysAgo),
                FirstPublishedAtUtc = nowUtc.AddDays(-daysAgo),
                IsFeatured = featured,
                RelatedEventId = related?.Id,
            };
            article.CoverImage = await ImageAsync($"{slug}.svg", TestArt.Cover(Next(), width, height, motif), width, height, ka, en, ct);
            db.News.Add(article);
        }

        await NewsAsync("test-news-space-announcement", "მომდევნო STEM შაბათობა კოსმოსს მიეძღვნება", "The next STEM Saturday is about space",
            "ასტროფიზიკოსი მარიამ ლომიძე მოსწავლეებს ტელესკოპით დაკვირვების საიდუმლოებებს გაუზიარებს.", "Astrophysicist Mariam Lomidze shares how telescope observations work.",
            NewsCategory.EventAnnouncement, 1, 1600, 1000, Motif.Planet, spaceEvent, featured: true);
        await NewsAsync("test-news-heart-summary", "„გული და ჯანმრთელობა“ — როგორ ჩაიარა შეხვედრამ", "\"The heart and health\": how the meeting went",
            "ქუთაისში 90-მა მოსწავლემ საკუთარი პულსი გაზომა და კარდიოლოგს კითხვები დაუსვა.", "In Kutaisi, 90 students measured their pulse and questioned a cardiologist.",
            NewsCategory.EventSummary, 26, 1200, 1500, Motif.Stage, heart);
        await NewsAsync("test-news-robots-registration", "რობოტების სახელოსნოზე რეგისტრაცია დაიწყო", "Registration is open for the robot workshop",
            "ადგილები შეზღუდულია: სახელოსნოში 30 მოსწავლე მიიღებს მონაწილეობას.", "Places are limited: 30 students can take part.",
            NewsCategory.Opportunity, 4, 1600, 900, Motif.Circuit, robots);
        await NewsAsync("test-news-bridges-summary", "ქაღალდის ხიდმა 4 კილოგრამი გაუძლო", "A paper bridge held 4 kilograms",
            "„როგორ დგას ხიდები?“ — შეხვედრის გამარჯვებულმა გუნდმა რეკორდი დაამყარა.", "The winning team at \"How do bridges stand?\" set a record.",
            NewsCategory.Achievement, 40, 1200, 1200, Motif.Bridge, bridges);
        await NewsAsync("test-news-dna-summary", "მარწყვის დნმ სკოლის ლაბორატორიაში", "Strawberry DNA in a school lab",
            "მოსწავლეებმა დნმ საკუთარი ხელით გამოყვეს და მიკროსკოპით დააკვირდნენ.", "Students extracted DNA by hand and looked at it under a microscope.",
            NewsCategory.EventSummary, 54, 1600, 1100, Motif.Molecule, dna);
        await NewsAsync("test-news-ai-summary", "ნეირონული ქსელი კატასა და ძაღლს ვერ არჩევდა", "The neural network could not tell cats from dogs",
            "ხელოვნური ინტელექტის შეხვედრაზე მოსწავლეებმა მოდელის შეცდომები თავად აღმოაჩინეს.", "At the AI meeting, students found the model's mistakes themselves.",
            NewsCategory.EventSummary, 68, 1200, 1500, Motif.Circuit, ai);
        await NewsAsync("test-news-ambassadors-call", "STEM ელჩების მეორე ნაკადი", "The second group of STEM ambassadors",
            "ვიწვევთ მოსწავლეებს, რომლებსაც სურთ საკუთარ სკოლაში მეცნიერული აქტივობის ჩატარება.", "Inviting students who want to run a science activity at their school.",
            NewsCategory.Announcement, 12, 1600, 1000, Motif.Atom, null);
        await NewsAsync("test-news-data-week", "მონაცემთა კვირეული მოსწავლეებისთვის", "A data week for students",
            "ხუთი დღე, ხუთი პატარა კვლევა: როგორ ვაგროვებთ და ვაანალიზებთ მონაცემებს.", "Five days, five small studies: collecting and analysing data.",
            NewsCategory.General, 20, 1600, 900, Motif.Bars, null);

        // ---------- Resources ----------
        var order = 0;
        async Task<Resource> ResourceAsync(string slug, ResourceType type, string ka, string en, string descriptionKa, string descriptionEn,
            Person? author, Event? ev, Discipline field, Motif motif, string? url = null, MediaAsset? file = null, params Tag[] resourceTags)
        {
            var resource = new Resource
            {
                ProjectId = project.Id,
                Slug = slug,
                Type = type,
                Title = new(ka, en),
                Description = new(descriptionKa, descriptionEn),
                ExternalUrl = url,
                File = file,
                AuthorId = author?.Id,
                EventId = ev?.Id,
                Status = PublicationStatus.Published,
                PublishedAtUtc = nowUtc.AddDays(-3 - order * 4),
            };
            order++;
            var (w, h) = type == ResourceType.Photo ? (1200, 1500) : (1600, 900);
            resource.Thumbnail = await ImageAsync($"{slug}-thumb.svg", TestArt.Cover(Next(), w, h, motif), w, h, ka, en, ct);
            resource.Disciplines.Add(field);
            resource.Tags.AddRange(resourceTags);
            db.Resources.Add(resource);
            return resource;
        }

        const string License = "Blender Foundation-ის ღია ფილმი (CC BY) — სატესტო ვიდეო.";
        const string LicenseEn = "Blender Foundation open movie (CC BY), used as a test video.";
        await ResourceAsync(Marker, ResourceType.Video, "სატესტო ვიდეო 1: Big Buck Bunny", "Test video 1: Big Buck Bunny", License, LicenseEn,
            davit, ai, cs, Motif.Circuit, "https://www.youtube.com/watch?v=aqz-KE-bpKQ", resourceTags: data);
        await ResourceAsync("test-video-02", ResourceType.Video, "სატესტო ვიდეო 2: Sintel", "Test video 2: Sintel", License, LicenseEn,
            ana, dna, bio, Motif.Molecule, "https://www.youtube.com/watch?v=eRsGyueVLvQ");
        await ResourceAsync("test-video-03", ResourceType.Video, "სატესტო ვიდეო 3: Tears of Steel", "Test video 3: Tears of Steel", License, LicenseEn,
            levan, robots, eng, Motif.Circuit, "https://www.youtube.com/watch?v=R6MlUcmOul8", resourceTags: robotics);
        await ResourceAsync("test-video-04", ResourceType.Video, "სატესტო ვიდეო 4: Spring", "Test video 4: Spring", License, LicenseEn,
            mariam, spaceEvent, math, Motif.Planet, "https://www.youtube.com/watch?v=WhWc3b3KhnY", resourceTags: space);
        await ResourceAsync("test-video-05", ResourceType.Video, "სატესტო ვიდეო 5: Caminandes 3", "Test video 5: Caminandes 3", License, LicenseEn,
            nino, heart, health, Motif.Waves, "https://www.youtube.com/watch?v=SkVqJ1SGeL0");

        async Task<MediaAsset> PdfAsync(string name, string title, bool slides, string ka, string en)
        {
            var pages = slides
                ? new List<string[]> { new[] { title, "Slide 1 - Introduction" }, new[] { "Key idea", "Slide 2 - one experiment, one question" }, new[] { "Try it yourself", "Slide 3 - homework for the next meeting" } }
                : new List<string[]> { new[] { title, "Generated test document.", "1. Read the question.", "2. Make a prediction.", "3. Run the experiment and write down the result." } };
            var bytes = TestArt.Pdf(pages, slides);
            return await SaveAsync($"{name}.pdf", bytes, "application/pdf", slides ? MediaKind.Presentation : MediaKind.Document, null, null, ka, en, ct);
        }

        await ResourceAsync("test-slides-ai", ResourceType.Presentation, "ხელოვნური ინტელექტის საფუძვლები — სლაიდები", "AI basics: slides",
            "შეხვედრის პრეზენტაცია: ნეირონი, შრე, სწავლება.", "Meeting slides: neuron, layer, training.", davit, ai, cs, Motif.Circuit,
            file: await PdfAsync("test-slides-ai", "AI basics", true, "ხელოვნური ინტელექტის საფუძვლები", "AI basics"), resourceTags: data);
        await ResourceAsync("test-slides-dna", ResourceType.Presentation, "დნმ-ის სტრუქტურა — სლაიდები", "DNA structure: slides",
            "ორმაგი სპირალი და მისი აღმოჩენის ისტორია.", "The double helix and the story of its discovery.", ana, dna, bio, Motif.Molecule,
            file: await PdfAsync("test-slides-dna", "DNA structure", true, "დნმ-ის სტრუქტურა", "DNA structure"));
        await ResourceAsync("test-slides-bridges", ResourceType.Presentation, "ხიდების კონსტრუქციები — სლაიდები", "Bridge structures: slides",
            "თაღი, ფერმა და ვანტური ხიდი — რით განსხვავდება.", "Arch, truss and cable-stayed bridges compared.", levan, bridges, eng, Motif.Bridge,
            file: await PdfAsync("test-slides-bridges", "Bridge structures", true, "ხიდების კონსტრუქციები", "Bridge structures"), resourceTags: experiment);
        await ResourceAsync("test-doc-worksheet", ResourceType.Document, "ექსპერიმენტის სამუშაო ფურცელი", "Experiment worksheet",
            "დაბეჭდე და შეავსე ექსპერიმენტის დროს.", "Print it and fill it in during the experiment.", tamar, dna, bio, Motif.Molecule,
            file: await PdfAsync("test-doc-worksheet", "Experiment worksheet", false, "სამუშაო ფურცელი", "Worksheet"), resourceTags: experiment);
        await ResourceAsync("test-doc-student-guide", ResourceType.Document, "მოსწავლის გზამკვლევი", "Student guide",
            "როგორ მოვემზადოთ STEM შაბათობისთვის და რა კითხვები დავსვათ.", "How to prepare for a STEM Saturday and what to ask.", giorgi, null, cs, Motif.Atom,
            file: await PdfAsync("test-doc-student-guide", "Student guide", false, "მოსწავლის გზამკვლევი", "Student guide"));
        await ResourceAsync("test-doc-mentor-handbook", ResourceType.Document, "მენტორის სახელმძღვანელო", "Mentor handbook",
            "მენტორის როლი, შეხვედრის გეგმა და შეფასება.", "The mentor's role, meeting plan and evaluation.", nino, null, health, Motif.Waves,
            file: await PdfAsync("test-doc-mentor-handbook", "Mentor handbook", false, "მენტორის სახელმძღვანელო", "Mentor handbook"));

        var photo1 = await ImageAsync("test-photo-bridges.svg", TestArt.Cover(Next(), 1600, 1000, Motif.Stage), 1600, 1000, "ხიდების შეჯიბრი", "Bridge contest", ct);
        var photo2 = await ImageAsync("test-photo-heart.svg", TestArt.Cover(Next(), 1600, 1000, Motif.Stage), 1600, 1000, "პულსის გაზომვა", "Measuring the pulse", ct);
        await ResourceAsync("test-photo-bridges", ResourceType.Photo, "ფოტოები: ქაღალდის ხიდების შეჯიბრი", "Photos: paper bridge contest",
            "გამარჯვებული გუნდი და მათი ხიდი.", "The winning team and their bridge.", null, bridges, eng, Motif.Bridge, file: photo1, resourceTags: experiment);
        await ResourceAsync("test-photo-heart", ResourceType.Photo, "ფოტოები: გული და ჯანმრთელობა", "Photos: the heart and health",
            "მოსწავლეები პულსს ზომავენ.", "Students measuring their pulse.", null, heart, health, Motif.Waves, file: photo2);
        await ResourceAsync("test-link-phet", ResourceType.Link, "PhET ინტერაქტიული სიმულაციები", "PhET interactive simulations",
            "უფასო ფიზიკისა და ქიმიის სიმულაციები ბრაუზერში.", "Free physics and chemistry simulations in the browser.", mariam, null, math, Motif.Atom,
            "https://phet.colorado.edu/");
        await ResourceAsync("test-link-scratch", ResourceType.Link, "Scratch — დაპროგრამება დამწყებთათვის", "Scratch: programming for beginners",
            "ვიზუალური დაპროგრამება, რომლითაც პირველი თამაში 20 წუთში იქმნება.", "Visual programming: your first game in 20 minutes.", giorgi, null, cs, Motif.Circuit,
            "https://scratch.mit.edu/", resourceTags: robotics);

        // ---------- STEM ambassadors ----------
        async Task ActivityAsync(string slug, string ka, string en, string schoolKa, string schoolEn, string regionKa, string regionEn, int daysAgo, Motif motif)
        {
            var activity = new SchoolActivity
            {
                ProjectId = project.Id,
                Slug = slug,
                Title = new(ka, en),
                Summary = new("STEM ელჩებმა საკუთარ სკოლაში მეცნიერული აქტივობა ჩაატარეს.", "STEM ambassadors ran a science activity at their school."),
                Body = new("<p>მოსწავლეებმა მენტორის დახმარებით დაგეგმეს და ჩაატარეს აქტივობა უმცროსი კლასებისთვის.</p>", "<p>With a mentor's help, students planned and ran an activity for younger classes.</p>"),
                SchoolName = new(schoolKa, schoolEn),
                Region = new(regionKa, regionEn),
                ActivityDate = today.AddDays(-daysAgo),
                Status = PublicationStatus.Published,
                MediaConsentConfirmed = true,
                ConsentReference = "TEST",
            };
            activity.CoverImage = await ImageAsync($"{slug}.svg", TestArt.Cover(Next(), 1600, 1000, motif), 1600, 1000, ka, en, ct);
            db.SchoolActivities.Add(activity);
        }

        await ActivityAsync("test-activity-volcano", "ვულკანის მოდელი დაწყებით კლასებში", "A volcano model for primary classes", "სატესტო სკოლა №1", "Test school No. 1", "იმერეთი", "Imereti", 15, Motif.Molecule);
        await ActivityAsync("test-activity-coding", "სკოლის პირველი კოდინგის კლუბი", "The school's first coding club", "სატესტო სკოლა №2", "Test school No. 2", "თბილისი", "Tbilisi", 30, Motif.Circuit);
        await ActivityAsync("test-activity-stars", "ვარსკვლავებზე დაკვირვების ღამე", "A stargazing night", "სატესტო სკოლა №3", "Test school No. 3", "კახეთი", "Kakheti", 45, Motif.Planet);
        await ActivityAsync("test-activity-bridges", "ხიდების შეჯიბრი სკოლაში", "A bridge contest at school", "სატესტო სკოლა №4", "Test school No. 4", "აჭარა", "Adjara", 60, Motif.Bridge);

        // The original demo items point at a placeholder video id; give them a real one.
        foreach (var resource in await db.Resources.Where(r => r.ExternalUrl != null && r.ExternalUrl.Contains("DEMO0000001")).ToListAsync(ct))
            resource.ExternalUrl = "https://www.youtube.com/watch?v=mN0zPOpADL4";
        foreach (var ev in await db.Events.Where(e => e.RecordingUrl != null && e.RecordingUrl.Contains("DEMO0000001")).ToListAsync(ct))
            ev.RecordingUrl = "https://www.youtube.com/watch?v=mN0zPOpADL4";

        await db.SaveChangesAsync(ct);
        return true;
    }

    private int Next() => ++_art;

    private Tag Tag(string slug, string ka, string en) => new() { Slug = slug, Name = new(ka, en) };

    private Task<MediaAsset> ImageAsync(string name, byte[] svg, int width, int height, string altKa, string altEn, CancellationToken ct) =>
        SaveAsync(name, svg, "image/svg+xml", MediaKind.Image, width, height, altKa, altEn, ct);

    private async Task<MediaAsset> SaveAsync(string name, byte[] bytes, string contentType, MediaKind kind, int? width, int? height,
        string altKa, string altEn, CancellationToken ct)
    {
        var path = $"test/{name}";
        await storage.DeleteAsync(path, ct);
        using (var stream = new MemoryStream(bytes))
            await storage.SaveAsync(stream, path, ct);

        var asset = new MediaAsset
        {
            StoragePath = path,
            OriginalFileName = name,
            ContentType = contentType,
            SizeBytes = bytes.Length,
            Kind = kind,
            Width = width,
            Height = height,
            Sha256 = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(),
            AltText = new LocalizedText(altKa, altEn),
        };
        db.Media.Add(asset);
        return asset;
    }
}
