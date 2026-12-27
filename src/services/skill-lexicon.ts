export interface SkillLexiconEntry {
  canonical: string;
  aliases: string[];
  category: 'TECHNICAL' | 'TOOL' | 'SOFT_SKILL' | 'CERTIFICATION' | 'INDUSTRY';
  learningPath?: string;
}

export const SKILL_LEXICON: SkillLexiconEntry[] = [
  // Programming & Web
  { canonical: 'TypeScript', aliases: ['typescript', 'ts'], category: 'TECHNICAL', learningPath: 'Complete the official TypeScript Handbook and refactor a JavaScript API project with strict types.' },
  { canonical: 'JavaScript', aliases: ['javascript', 'es6', 'ecmascript', 'js'], category: 'TECHNICAL', learningPath: 'Practice modern ES2022+ async patterns and DOM/API fundamentals.' },
  { canonical: 'Python', aliases: ['python', 'python3'], category: 'TECHNICAL', learningPath: 'Build data automation or FastAPI microservices using typed Python 3.' },
  { canonical: 'Java', aliases: ['java', 'jdk', 'jvm'], category: 'TECHNICAL', learningPath: 'Build REST services with Java 21 and Spring Boot.' },
  { canonical: 'C#', aliases: ['c#', 'csharp', '.net', 'dotnet', 'asp.net'], category: 'TECHNICAL', learningPath: 'Build an ASP.NET Core Web API with Entity Framework Core.' },
  { canonical: 'Go', aliases: ['golang'], category: 'TECHNICAL', learningPath: 'Complete Tour of Go and build a concurrent HTTP service.' },
  { canonical: 'SQL', aliases: ['sql', 'tsql', 'pl/sql', 'structured query language'], category: 'TECHNICAL', learningPath: 'Practice window functions, CTEs, indexing, and query execution plans on PostgreSQL.' },
  { canonical: 'React', aliases: ['react', 'reactjs', 'react.js'], category: 'TECHNICAL', learningPath: 'Build a data-driven application using React hooks, state management, and component testing.' },
  { canonical: 'Next.js', aliases: ['next.js', 'nextjs'], category: 'TECHNICAL', learningPath: 'Build a full-stack App Router project with Server Components and Route Handlers.' },
  { canonical: 'Node.js', aliases: ['node.js', 'nodejs', 'express.js', 'expressjs'], category: 'TECHNICAL', learningPath: 'Build REST APIs with Node.js, authentication, validation, and automated tests.' },
  { canonical: 'FastAPI', aliases: ['fastapi'], category: 'TECHNICAL', learningPath: 'Create an async Python REST service with Pydantic v2 validation and OpenAPI docs.' },
  { canonical: 'Django', aliases: ['django', 'django rest framework', 'drf'], category: 'TECHNICAL', learningPath: 'Build a Django ORM + DRF API with role-based permissions.' },
  { canonical: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss', 'tailwind css'], category: 'TECHNICAL' },
  { canonical: 'HTML/CSS', aliases: ['html', 'html5', 'css', 'css3'], category: 'TECHNICAL' },
  { canonical: 'REST APIs', aliases: ['rest api', 'rest apis', 'restful', 'restful api'], category: 'TECHNICAL', learningPath: 'Design resource-oriented HTTP endpoints with OpenAPI schemas, status codes, and pagination.' },
  { canonical: 'GraphQL', aliases: ['graphql', 'apollo'], category: 'TECHNICAL', learningPath: 'Implement a typed GraphQL schema with resolvers and DataLoader batching.' },

  // Data, BI & Databases
  { canonical: 'PostgreSQL', aliases: ['postgresql', 'postgres', 'psql'], category: 'TECHNICAL', learningPath: 'Practice relational schema design, ACID transactions, JSONB indexing, and migrations.' },
  { canonical: 'MySQL', aliases: ['mysql', 'mariadb'], category: 'TECHNICAL' },
  { canonical: 'MongoDB', aliases: ['mongodb', 'nosql'], category: 'TECHNICAL' },
  { canonical: 'Redis', aliases: ['redis'], category: 'TOOL' },
  { canonical: 'Prisma', aliases: ['prisma', 'prisma orm'], category: 'TOOL' },
  { canonical: 'Excel', aliases: ['excel', 'microsoft excel', 'spreadsheets', 'spreadsheet'], category: 'TOOL', learningPath: 'Master PivotTables, XLOOKUP, conditional modeling, and Power Query.' },
  { canonical: 'Advanced Excel', aliases: ['advanced excel', 'pivottables', 'pivot tables', 'xlookup', 'vlookup', 'power query', 'vba'], category: 'TOOL', learningPath: 'Practice PivotTables, XLOOKUP, INDEX/MATCH, Power Query transformations, and dynamic arrays.' },
  { canonical: 'Power BI', aliases: ['power bi', 'powerbi', 'dax'], category: 'TOOL', learningPath: 'Build an interactive executive dashboard using Power Query star schemas and DAX measures.' },
  { canonical: 'Tableau', aliases: ['tableau'], category: 'TOOL', learningPath: 'Create calculated fields, LOD expressions, and interactive KPI storyboards in Tableau Public.' },
  { canonical: 'Machine Learning', aliases: ['machine learning', 'ml', 'scikit-learn', 'sklearn', 'pytorch', 'tensorflow'], category: 'TECHNICAL', learningPath: 'Build end-to-end supervised pipelines with cross-validation, feature engineering, and error analysis.' },
  { canonical: 'NLP / LLMs', aliases: ['nlp', 'natural language processing', 'llm', 'llms', 'rag', 'openai api', 'prompt engineering', 'langchain'], category: 'TECHNICAL', learningPath: 'Build a schema-validated RAG and structured-output pipeline with evaluation benchmarks.' },
  { canonical: 'Data Analysis', aliases: ['data analysis', 'data analytics', 'pandas', 'numpy', 'statistical analysis'], category: 'TECHNICAL' },
  { canonical: 'dbt', aliases: ['dbt', 'data build tool'], category: 'TOOL', learningPath: 'Complete dbt Fundamentals to build modular, tested SQL transformation models.' },
  { canonical: 'Snowflake', aliases: ['snowflake', 'bigquery', 'redshift', 'data warehouse'], category: 'TOOL' },

  // Cloud, DevOps & Tools
  { canonical: 'AWS', aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda', 'rds'], category: 'TOOL', learningPath: 'Deploy a containerized web service on AWS using IAM least-privilege, RDS, and S3.' },
  { canonical: 'Azure', aliases: ['azure', 'microsoft azure', 'azure app service'], category: 'TOOL' },
  { canonical: 'Google Cloud', aliases: ['gcp', 'google cloud', 'cloud run'], category: 'TOOL' },
  { canonical: 'Docker', aliases: ['docker', 'containers', 'containerization', 'dockerfile'], category: 'TOOL', learningPath: 'Containerize a multi-service app with multi-stage Dockerfiles and Docker Compose.' },
  { canonical: 'Kubernetes', aliases: ['kubernetes', 'k8s', 'helm'], category: 'TOOL', learningPath: 'Deploy workloads using Deployments, Services, Ingress, and ConfigMaps on a local kind/minikube cluster.' },
  { canonical: 'CI/CD', aliases: ['ci/cd', 'cicd', 'github actions', 'gitlab ci', 'jenkins', 'continuous integration'], category: 'TOOL', learningPath: 'Configure automated lint, unit test, build, and deployment workflows in GitHub Actions.' },
  { canonical: 'Git', aliases: ['git', 'github', 'gitlab', 'version control'], category: 'TOOL' },
  { canonical: 'Linux', aliases: ['linux', 'bash', 'shell scripting'], category: 'TOOL' },
  { canonical: 'Jira', aliases: ['jira', 'confluence'], category: 'TOOL' },
  { canonical: 'Figma', aliases: ['figma', 'wireframing', 'prototyping'], category: 'TOOL' },
  { canonical: 'Automated Testing', aliases: ['unit testing', 'integration testing', 'jest', 'vitest', 'playwright', 'cypress', 'pytest', 'tdd'], category: 'TECHNICAL', learningPath: 'Write unit, API integration, and end-to-end Playwright/Vitest test suites.' },
  { canonical: 'Cybersecurity / Auth', aliases: ['oauth', 'oauth2', 'jwt', 'rbac', 'owasp', 'authentication', 'security'], category: 'TECHNICAL' },

  // Soft Skills & Management
  { canonical: 'Agile / Scrum', aliases: ['agile', 'scrum', 'kanban', 'sprint planning'], category: 'SOFT_SKILL' },
  { canonical: 'Project Management', aliases: ['project management', 'program management', 'roadmap', 'resource planning'], category: 'SOFT_SKILL' },
  { canonical: 'Stakeholder Management', aliases: ['stakeholder management', 'stakeholders', 'cross-functional', 'client communication', 'executive reporting'], category: 'SOFT_SKILL' },
  { canonical: 'Team Leadership', aliases: ['team leadership', 'mentoring', 'people management', 'led a team', 'supervising'], category: 'SOFT_SKILL' },
  { canonical: 'Problem Solving', aliases: ['problem solving', 'problem-solving', 'troubleshooting', 'analytical thinking', 'root cause analysis'], category: 'SOFT_SKILL' },
  { canonical: 'Communication', aliases: ['communication', 'written communication', 'verbal communication', 'presentation skills'], category: 'SOFT_SKILL' },
  { canonical: 'Customer Relationship Management', aliases: ['crm', 'salesforce', 'hubspot', 'customer relationships', 'account management', 'sales operations'], category: 'INDUSTRY' },

  // Certifications
  { canonical: 'PMP', aliases: ['pmp', 'project management professional'], category: 'CERTIFICATION', learningPath: 'Review PMI PMBOK domains and complete 35 contact hours toward PMP eligibility.' },
  { canonical: 'AWS Certified', aliases: ['aws certified', 'aws solutions architect', 'aws developer associate'], category: 'CERTIFICATION', learningPath: 'Study AWS Well-Architected Framework pillars and practice exam labs.' },
  { canonical: 'CPA / ACCA', aliases: ['cpa', 'acca', 'cfa', 'chartered accountant'], category: 'CERTIFICATION' },
  { canonical: 'Certified ScrumMaster (CSM)', aliases: ['csm', 'certified scrummaster', 'psm', 'professional scrum master'], category: 'CERTIFICATION' },
  { canonical: 'CompTIA Security+ / CISSP', aliases: ['security+', 'cissp', 'ceh', 'cisa'], category: 'CERTIFICATION' },
  { canonical: 'SHRM-CP / PHR', aliases: ['shrm-cp', 'shrm', 'phr', 'sphr'], category: 'CERTIFICATION' },
  { canonical: 'Google Data Analytics Certificate', aliases: ['google data analytics', 'microsoft certified: power bi', 'pl-300'], category: 'CERTIFICATION' },

  // Industry Domains
  { canonical: 'FinTech / Financial Services', aliases: ['fintech', 'banking', 'financial services', 'payments', 'accounting'], category: 'INDUSTRY' },
  { canonical: 'SaaS / B2B Software', aliases: ['saas', 'b2b', 'cloud software', 'enterprise software'], category: 'INDUSTRY' },
  { canonical: 'E-Commerce / Retail', aliases: ['e-commerce', 'ecommerce', 'retail', 'supply chain', 'logistics'], category: 'INDUSTRY' },
  { canonical: 'Healthcare / MedTech', aliases: ['healthcare', 'hipaa', 'clinical', 'medtech'], category: 'INDUSTRY' },
];

// Related / partial match adjacency pairs (e.g., JD wants "Advanced Excel", candidate has "Excel")
export const ADJACENT_SKILL_MAP: Record<string, string[]> = {
  'Advanced Excel': ['Excel', 'Data Analysis', 'Power BI'],
  'Next.js': ['React', 'TypeScript', 'JavaScript'],
  'React': ['JavaScript', 'TypeScript', 'HTML/CSS'],
  'TypeScript': ['JavaScript'],
  'FastAPI': ['Python', 'Django', 'REST APIs'],
  'Django': ['Python', 'FastAPI', 'REST APIs'],
  'PostgreSQL': ['SQL', 'MySQL', 'Prisma'],
  'MySQL': ['SQL', 'PostgreSQL'],
  'Snowflake': ['PostgreSQL'],
  'dbt': ['Snowflake'],
  'Kubernetes': ['Docker', 'CI/CD', 'AWS', 'Linux'],
  'Docker': ['Linux', 'CI/CD'],
  'Power BI': ['Tableau', 'Advanced Excel', 'Excel', 'Data Analysis'],
  'Tableau': ['Power BI', 'Data Analysis', 'Excel'],
  'AWS': ['Azure', 'Google Cloud', 'Docker'],
  'Azure': ['AWS', 'Google Cloud'],
  'Google Cloud': ['AWS', 'Azure'],
  'GraphQL': ['REST APIs', 'Node.js'],
  'PMP': ['Project Management', 'Agile / Scrum'],
  'Certified ScrumMaster (CSM)': ['Agile / Scrum', 'Project Management'],
  'AWS Certified': ['AWS'],
};

export function matchLexiconInText(text: string): Array<{
  entry: SkillLexiconEntry;
  count: number;
}> {
  const lower = ` ${text.toLowerCase()} `;
  const found: Array<{ entry: SkillLexiconEntry; count: number }> = [];

  for (const entry of SKILL_LEXICON) {
    let totalCount = 0;
    for (const alias of entry.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'gi');
      const matches = lower.match(regex);
      if (matches) totalCount += matches.length;
    }
    if (totalCount > 0) {
      found.push({ entry, count: totalCount });
    }
  }

  return found;
}
